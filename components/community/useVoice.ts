"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { db, friendly } from "@/lib/community";

// Real browser-to-browser audio (WebRTC). The database carries only the call set-up messages,
// and only between people the server's permissions let into the same voice channel.
const ICE: RTCIceServer[] = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
if (process.env.NEXT_PUBLIC_TURN_URL) {
  ICE.push({ urls: process.env.NEXT_PUBLIC_TURN_URL, username: process.env.NEXT_PUBLIC_TURN_USERNAME, credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL });
}

export type Peer = { user_id: string; muted: boolean; deafened: boolean; can_speak: boolean; joined_at: string; state: string };
type Link = { pc: RTCPeerConnection; audio: HTMLAudioElement; theirs: string; started: number };
type Signal = { id: number; from_id: string; payload: RTCSessionDescriptionInit };

const gathered = (pc: RTCPeerConnection) => new Promise<void>((done) => {
  if (pc.iceGatheringState === "complete") return done();
  const timer = setTimeout(done, 2500);
  pc.addEventListener("icegatheringstatechange", () => {
    if (pc.iceGatheringState === "complete") { clearTimeout(timer); done(); }
  });
});

export function useVoice(me: string) {
  const [channel, setChannel] = useState<string | null>(null);
  const [peers, setPeers] = useState<Peer[]>([]);
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [status, setStatus] = useState<"off" | "connecting" | "connected">("off");
  const [error, setError] = useState("");
  const [speaking, setSpeaking] = useState<string[]>([]);
  const ref = useRef({
    channel: null as string | null, muted: false, deafened: false, busy: false, mic: null as MediaStream | null,
    links: new Map<string, Link>(), meters: new Map<string, AnalyserNode>(), audio: null as AudioContext | null,
  });

  const meter = useCallback((id: string, stream: MediaStream) => {
    const r = ref.current;
    if (!r.audio) return;
    const analyser = r.audio.createAnalyser();
    analyser.fftSize = 512;
    r.audio.createMediaStreamSource(stream).connect(analyser);
    r.meters.set(id, analyser);
  }, []);

  const drop = useCallback((id: string) => {
    const link = ref.current.links.get(id);
    if (!link) return;
    link.pc.close();
    link.audio.srcObject = null;
    ref.current.links.delete(id);
    ref.current.meters.delete(id);
  }, []);

  const leave = useCallback(async () => {
    const r = ref.current;
    if (!r.channel) return;
    r.channel = null;
    [...r.links.keys()].forEach(drop);
    r.mic?.getTracks().forEach((t) => t.stop());
    r.mic = null;
    r.audio?.close();
    r.audio = null;
    r.meters.clear();
    setChannel(null); setPeers([]); setStatus("off"); setSpeaking([]);
    await db().rpc("voice_leave");
  }, [drop]);

  const connect = useCallback((id: string, theirs: string) => {
    const r = ref.current;
    drop(id);
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const audio = new Audio();
    audio.autoplay = true;
    const link = { pc, audio, theirs, started: Date.now() };
    r.links.set(id, link);
    if (r.mic) r.mic.getTracks().forEach((t) => pc.addTrack(t, r.mic!));
    else pc.addTransceiver("audio", { direction: "recvonly" });
    pc.ontrack = (e) => {
      const stream = e.streams[0] ?? new MediaStream([e.track]);
      audio.srcObject = stream;
      audio.play().catch(() => setError("Tap anywhere to hear the others."));
      meter(id, stream);
    };
    return link;
  }, [drop, meter]);

  const tick = useCallback(async () => {
    const r = ref.current;
    const room = r.channel;
    if (!room || r.busy) return;
    r.busy = true;
    try {
      const supabase = db();
      const beat = await supabase.rpc("voice_join", { c: room, p_muted: r.muted, p_deafened: r.deafened });
      if (beat.error) {
        // Kicked, timed out or lost permission.
        if (!beat.error.message.toLowerCase().includes("fetch")) { setError(friendly(beat.error.message)); await leave(); }
        return;
      }
      const [sessions, signals] = await Promise.all([
        supabase.from("voice_sessions").select("user_id, muted, deafened, can_speak, joined_at, last_seen").eq("channel_id", room),
        supabase.from("voice_signals").select("id, from_id, payload").eq("to_id", me).eq("channel_id", room).order("id"),
      ]);
      if (r.channel !== room || !sessions.data) return;
      const fresh = sessions.data.filter((s) => Date.now() - Date.parse(s.last_seen) < 45_000);
      const others = fresh.filter((s) => s.user_id !== me);
      for (const id of [...r.links.keys()]) if (!others.some((s) => s.user_id === id)) drop(id);

      for (const signal of (signals.data ?? []) as Signal[]) {
        await supabase.from("voice_signals").delete().eq("id", signal.id);
        const from = others.find((s) => s.user_id === signal.from_id);
        if (!from) continue;
        if (signal.payload.type === "offer") {
          const { pc } = connect(from.user_id, from.joined_at);
          await pc.setRemoteDescription(signal.payload);
          await pc.setLocalDescription(await pc.createAnswer());
          await gathered(pc);
          await supabase.from("voice_signals").insert({ channel_id: room, to_id: from.user_id, payload: pc.localDescription!.toJSON() });
        } else {
          const link = r.links.get(from.user_id);
          if (link?.pc.signalingState === "have-local-offer") await link.pc.setRemoteDescription(signal.payload);
        }
      }
      // Of each pair, the lower id makes the call. Stuck or broken calls are redone.
      for (const s of others) {
        if (me > s.user_id) continue;
        const link = r.links.get(s.user_id);
        const stuck = link && Date.now() - link.started > 12_000 && link.pc.connectionState !== "connected";
        if (link && link.theirs === s.joined_at && !stuck && link.pc.connectionState !== "failed") continue;
        const { pc } = connect(s.user_id, s.joined_at);
        await pc.setLocalDescription(await pc.createOffer());
        await gathered(pc);
        await supabase.from("voice_signals").insert({ channel_id: room, to_id: s.user_id, payload: pc.localDescription!.toJSON() });
      }
      for (const s of others) {
        const link = r.links.get(s.user_id);
        if (link) link.audio.muted = r.deafened || !s.can_speak;
      }
      const self = fresh.find((s) => s.user_id === me);
      if (self && !self.can_speak) r.mic?.getAudioTracks().forEach((t) => (t.enabled = false));
      setPeers(fresh.map((s) => ({ ...s, state: s.user_id === me ? "connected" : r.links.get(s.user_id)?.pc.connectionState ?? "new" })));
      setStatus("connected");
    } finally {
      r.busy = false;
    }
  }, [me, connect, drop, leave]);

  const join = useCallback(async (room: string, canSpeak: boolean) => {
    setError("");
    await leave();
    const r = ref.current;
    setStatus("connecting");
    if (canSpeak) {
      try {
        r.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      } catch {
        setError("Microphone not available, so you joined listen-only. Allow the microphone to speak.");
      }
    }
    r.mic?.getAudioTracks().forEach((t) => (t.enabled = !r.muted));
    r.audio = new AudioContext();
    if (r.mic) meter(me, r.mic);
    const { error } = await db().rpc("voice_join", { c: room, p_muted: r.muted, p_deafened: r.deafened });
    if (error) {
      r.mic?.getTracks().forEach((t) => t.stop());
      r.mic = null;
      setStatus("off");
      setError(error.message.includes("full") ? "That voice channel is full (10 people)." : friendly(error.message));
      return;
    }
    r.channel = room;
    setChannel(room);
    tick();
  }, [leave, me, meter, tick]);

  const toggleMute = useCallback(() => {
    const r = ref.current;
    r.muted = !r.muted;
    r.mic?.getAudioTracks().forEach((t) => (t.enabled = !r.muted));
    setMuted(r.muted);
    tick();
  }, [tick]);

  const toggleDeafen = useCallback(() => {
    const r = ref.current;
    r.deafened = !r.deafened;
    r.links.forEach((l) => (l.audio.muted = r.deafened));
    setDeafened(r.deafened);
    tick();
  }, [tick]);

  useEffect(() => {
    if (!channel) return;
    const supabase = db();
    const live = supabase.channel(`voice:${channel}:${me}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "voice_signals", filter: `to_id=eq.${me}` }, () => tick())
      .subscribe();
    const timer = setInterval(tick, 1500);
    const talk = setInterval(() => {
      const now: string[] = [];
      ref.current.meters.forEach((a, id) => {
        const data = new Uint8Array(a.fftSize);
        a.getByteTimeDomainData(data);
        let sum = 0;
        for (const v of data) sum += (v - 128) ** 2;
        if (Math.sqrt(sum / data.length) > 6 && !(id === me && ref.current.muted)) now.push(id);
      });
      setSpeaking((old) => (old.join() === now.join() ? old : now));
    }, 200);
    const resume = () => { ref.current.audio?.resume(); ref.current.links.forEach((l) => l.audio.play().catch(() => {})); };
    window.addEventListener("click", resume);
    return () => { clearInterval(timer); clearInterval(talk); window.removeEventListener("click", resume); supabase.removeChannel(live); };
  }, [channel, me, tick]);

  // Leaving the server page ends the call.
  useEffect(() => () => { leave(); }, [leave]);

  return { channel, peers, muted, deafened, status, error, speaking, join, leave, toggleMute, toggleDeafen };
}
