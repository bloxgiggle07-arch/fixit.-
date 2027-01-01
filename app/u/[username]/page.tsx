import { plain } from "@/lib/plain";
import Empty from "@/components/Empty";
import Link from "next/link";
import { notFound } from "next/navigation";
import ActivityList, { ACTIVITY_FIELDS, type Activity } from "@/components/ActivityList";
import Avatar from "@/components/Avatar";
import Banner from "@/components/Banner";
import CardFrame from "@/components/CardFrame";
import CollectibleCard from "@/components/CollectibleCard";
import DecoratedName from "@/components/DecoratedName";
import Flame from "@/components/Flame";
import FollowButton from "@/components/FollowButton";
import Icon from "@/components/Icon";
import MemberRow, { type Member } from "@/components/MemberRow";
import OwnerBadge from "@/components/OwnerBadge";
import ProblemCard from "@/components/ProblemCard";
import TrustedBadge from "@/components/TrustedBadge";
import UserSafety from "@/components/UserSafety";
import XpBar from "@/components/XpBar";
import { createClient, getUserId } from "@/lib/supabase/server";
import { formatDate, PROBLEM_FIELDS, type Problem } from "@/lib/constants";
import { chestsLeft } from "@/lib/streak";
import { badgesFor } from "@/lib/badges";
import { COLLECTIBLE_FIELDS, levelTitle, themeStyle, type Collectible } from "@/lib/cosmetics";

const TABS = [["overview", "Overview"], ["posts", "Posts"], ["solutions", "Solutions"], ["achievements", "Achievements"], ["collectibles", "Collectibles"]] as const;

type Answer = {
  id: string; body: string; votes: number; accepted: boolean; problem_id: string;
  problems: { title: string } | null;
};

export default async function ProfilePage({ params, searchParams }: {
  params: Promise<{ username: string }>; searchParams: Promise<{ tab?: string }>;
}) {
  const { username } = await params;
  if (!/^[a-z0-9_]{3,20}$/.test(username)) notFound();
  const wanted = (await searchParams).tab;
  const tab = TABS.find(([id]) => id === wanted)?.[0] ?? "overview";

  const supabase = await createClient();
  const { data: user, error } = await supabase.from("profiles")
    .select("id, username, reputation, created_at, is_owner, is_trusted, bio, avatar_path, banner_path, banner_preset, banner_x, banner_y, banner_zoom, banner_effects, theme, custom_accent, frame, card_frame, decoration, favourites, xp, level, streak, streak_day, best_streak, chests_opened")
    .eq("username", username).maybeSingle();
  if (error) throw new Error("Could not load this profile.");
  if (!user) notFound();

  const head = { count: "exact" as const, head: true };
  const [viewer, accessResult, presence, rewards] = await Promise.all([
    getUserId(),
    supabase.rpc("profile_access", { who: user.id }),
    supabase.from("presence").select("last_seen").eq("user_id", user.id).maybeSingle(),
    supabase.from("competition_winners").select("rank").eq("user_id", user.id).eq("voided", false),
  ]);
  if (accessResult.error) throw new Error("Could not load this profile.");
  const access = accessResult.data;
  const mine = viewer === user.id;
  const open = access.see_profile as boolean;
  const online = presence.data && Date.now() - Date.parse(presence.data.last_seen) < 3 * 60_000;
  const block = viewer && !mine
    ? await supabase.from("blocks").select("blocked_id").eq("blocked_id", user.id).maybeSingle() : null;
  const champion = rewards.data?.filter((r) => r.rank === 1).length ?? 0;
  const podium = rewards.data?.length ?? 0;

  // Collectibles: the database only returns unlock rows the viewer is allowed to see.
  const [catalogue, owned] = await Promise.all([
    supabase.from("collectibles").select(COLLECTIBLE_FIELDS).order("sort"),
    supabase.from("user_collectibles").select("item_id, unlocked_at").eq("user_id", user.id),
  ]);
  const items = (catalogue.data ?? []) as Collectible[];
  const unlocked = new Map((owned.data ?? []).map((o) => [o.item_id as string, o.unlocked_at as string]));
  const percent = items.length ? Math.round((unlocked.size / items.length) * 100) : 0;
  const favourites = (user.favourites as string[]).map((id) => items.find((i) => i.id === id)).filter((i) => i && unlocked.has(i.id)) as Collectible[];

  // Only load what this tab shows, and only if the viewer may see it.
  let body: React.ReactNode = null;
  if (!open) {
    body = (
      <div className="card mt-4 text-center">
        <Icon name="shield" className="size-10 text-[var(--accent)]" />
        <p className="mt-2 font-bold">This profile is private</p>
        <p className="text-sm text-muted">Follow @{user.username} to see more. They approve each request.</p>
      </div>
    );
  } else if (tab === "posts") {
    const { data } = await supabase.from("problems").select(PROBLEM_FIELDS).eq("author_id", user.id)
      .order("created_at", { ascending: false }).limit(30);
    const problems = (data ?? []) as unknown as Problem[];
    body = problems.length === 0 ? <Empty kind="fix" className="mt-4">No problems posted yet.</Empty> : (
      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{problems.map((p) => <ProblemCard key={p.id} problem={p} />)}</div>
    );
  } else if (tab === "solutions") {
    const { data } = await supabase.from("solutions").select("id, body, votes, accepted, problem_id, problems(title)")
      .eq("author_id", user.id).order("created_at", { ascending: false }).limit(30);
    const answers = (data ?? []) as unknown as Answer[];
    body = answers.length === 0 ? <Empty kind="chat" className="mt-4">No solutions yet.</Empty> : answers.map((a) => (
      <Link key={a.id} href={`/problems/${a.problem_id}`} className="card card-hover mt-4 block break-words">
        <h3 className="font-bold">{a.problems?.title}</h3>
        <p className="mt-2 line-clamp-2 text-sm text-muted">{plain(a.body)}</p>
        <p className="mt-3 text-xs text-muted">▲ {a.votes}{a.accepted && " · ✓ Accepted"}</p>
      </Link>
    ));
  } else if (tab === "achievements" || tab === "collectibles") {
    if (!access.see_achievements) {
      body = <Empty kind="lock" className="mt-4">@{user.username} keeps this private.</Empty>;
    } else if (tab === "collectibles") {
      body = (
        <>
          <div className="card mt-4 !p-4">
            <p className="font-bold">Collection {percent}% complete <span className="text-sm font-normal text-muted">({unlocked.size} of {items.length})</span></p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/40"><div className="xp-fill h-full" style={{ width: `${percent}%` }} /></div>
            {mine && <Link href="/settings/appearance" className="btn-ghost mt-3 !py-2">Equip and showcase</Link>}
          </div>
          {(["card", "frame", "decoration", "badge"] as const).filter((kind) => items.some((i) => i.kind === kind)).map((kind) => (
            <section key={kind}>
              <h2 className="mt-8 text-lg font-semibold">{kind === "card" ? "Profile card frames" : kind === "frame" ? "Avatar frames" : kind === "decoration" ? "Name decorations" : "Badges"}</h2>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {items.filter((i) => i.kind === kind).map((i) => (
                  <CollectibleCard key={i.id} item={i} unlockedAt={unlocked.get(i.id)} name={user.username} avatar={user.avatar_path} />
                ))}
              </div>
            </section>
          ))}
        </>
      );
    } else {
      const [posted, shared, accepted, voted, earned] = await Promise.all([
        supabase.from("problems").select("id", head).eq("author_id", user.id),
        supabase.from("solutions").select("id", head).eq("author_id", user.id),
        supabase.from("solutions").select("id", head).eq("author_id", user.id).eq("accepted", true),
        supabase.from("solutions").select("votes").eq("author_id", user.id).gt("votes", 0).limit(1000),
        supabase.from("achievements").select("badge").eq("user_id", user.id),
      ]);
      const have = new Set((earned.data ?? []).map((a) => a.badge as string));
      const stats = {
        problems: posted.count ?? 0, solutions: shared.count ?? 0, accepted: accepted.count ?? 0,
        upvotes: (voted.data ?? []).reduce((sum, s) => sum + s.votes, 0), reputation: user.reputation,
      };
      body = (
        <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {badgesFor(stats).map((b) => {
            const done = user.is_owner || have.has(b.name) || b.earned;
            return (
              <li key={b.name} className={`card !p-4 ${done ? "!border-gold/70 shadow-[0_0_24px_rgba(232,195,106,0.25)]" : "opacity-55"}`}>
                <Icon name={done ? "trophy" : "Other"} className={`size-7 ${done ? "text-gold" : "text-muted"}`} />
                <p className="mt-2 font-extrabold">{b.name}</p>
                <p className="text-xs text-muted">{b.how}</p>
                <p className="mt-2 text-xs font-bold text-brand">{done ? "Unlocked" : `${b.progress} / ${b.goal}`}</p>
              </li>
            );
          })}
        </ul>
      );
    }
  } else {
    const [posted, shared, accepted, ahead, feed, recent, suggested] = await Promise.all([
      supabase.from("problems").select("id", head).eq("author_id", user.id),
      supabase.from("solutions").select("id", head).eq("author_id", user.id),
      supabase.from("solutions").select("id", head).eq("author_id", user.id).eq("accepted", true),
      supabase.from("profiles").select("id", head).gt("reputation", user.reputation),
      access.see_activity ? supabase.from("activity").select(ACTIVITY_FIELDS).eq("actor_id", user.id).order("id", { ascending: false }).limit(5) : null,
      supabase.rpc("follow_list", { who: user.id, kind: "followers", search: "", skip: 0 }),
      mine ? supabase.rpc("suggested_members") : null,
    ]);
    const stats = [
      ["Reputation", user.reputation], ["Problems", posted.count ?? 0], ["Solutions", shared.count ?? 0], ["Accepted", accepted.count ?? 0],
    ] as const;
    const followers = ((recent.data ?? []) as Member[]).slice(0, 6);
    body = (
      <>
        <dl className="card mt-4 grid grid-cols-2 gap-y-5 !px-2 !py-5 text-center sm:grid-cols-4 sm:divide-x sm:divide-line">
          {stats.map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse px-2">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="font-display text-3xl font-bold text-[var(--accent)]">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-muted">
          {user.reputation > 0 && ahead.count !== null && <b className="text-[var(--accent)]">Rank #{ahead.count + 1} · </b>}
          Joined {formatDate(user.created_at)}
        </p>
        {podium > 0 && (
          <div className="card mt-4 flex flex-wrap items-center gap-3 !border-gold/70 !p-4">
            <Icon name="trophy" className="size-8 text-gold" />
            {champion > 0 && <span className="chip !border-gold/60 !text-gold">Weekly Champion ×{champion}</span>}
            <span className="chip">Top 3 finishes ×{podium}</span>
          </div>
        )}
        {favourites.length > 0 && (
          <section>
            <h2 className="mt-8 text-lg font-semibold">Showcase</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {favourites.map((i) => <CollectibleCard key={i.id} item={i} unlockedAt={unlocked.get(i.id)} name={user.username} avatar={user.avatar_path} />)}
            </div>
          </section>
        )}
        {followers.length > 0 && (
          <section>
            <h2 className="mt-8 text-lg font-semibold">Recent followers</h2>
            <div className="mt-3 flex flex-wrap gap-3">
              {followers.map((f) => (
                <Link key={f.id} href={`/u/${f.username}`} className="flex w-16 flex-col items-center gap-1 text-xs">
                  <Avatar name={f.username} path={f.avatar_path} frame={f.frame} className="size-12" />
                  <span className="w-full truncate text-center text-muted">@{f.username}</span>
                </Link>
              ))}
            </div>
          </section>
        )}
        <h2 className="mt-8 text-lg font-semibold">Recent activity</h2>
        <div className="mt-3">
          {!access.see_activity ? <Empty kind="lock">Activity is private.</Empty>
            : feed?.data?.length ? <ActivityList items={feed.data as unknown as Activity[]} />
            : <Empty>Nothing yet.</Empty>}
        </div>
        {mine && (suggested?.data as Member[] | undefined)?.length ? (
          <section>
            <h2 className="mt-8 text-lg font-semibold">People you might follow</h2>
            <div className="mt-3 space-y-3">
              {(suggested!.data as Member[]).map((m) => (
                <MemberRow key={m.id} member={m}><FollowButton userId={m.id} status={null} /></MemberRow>
              ))}
            </div>
          </section>
        ) : null}
      </>
    );
  }

  return (
    <div className="themed wrap !max-w-4xl py-4 sm:py-8" style={themeStyle(user.theme, user.custom_accent)} data-theme-id={user.theme}>
      <CardFrame id={user.card_frame}>
        <div className="card animate-rise !p-0 shadow-[0_0_44px_-14px_var(--accent)]">
          <div className="relative">
            <Banner look={user} className="h-40 rounded-t-3xl sm:h-64" />
            <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#102019] to-transparent" />
          </div>
          <div className="p-5 sm:p-8">
            <div className="relative -mt-16 mb-3 flex w-fit sm:-mt-24">
              <span className="rounded-full bg-ink p-1 shadow-[0_0_28px_var(--accent)]">
                <Avatar name={user.username} path={user.avatar_path} frame={user.frame} className="size-24 text-4xl sm:size-28" />
              </span>
              {online && <span aria-label="Online" title="Online" className="absolute bottom-2 right-2 z-10 size-4 rounded-full border-2 border-ink bg-brand shadow-[0_0_10px_2px_rgba(52,211,153,0.9)]" />}
            </div>
            <h1 className="break-words text-2xl font-bold sm:text-4xl">
              <DecoratedName name={user.username} decoration={user.decoration} />
              <Flame user={user} /><OwnerBadge show={user.is_owner} /><TrustedBadge show={user.is_trusted} />
            </h1>
            <p className="chip mt-2">Lv {user.level} · {levelTitle(user.level)}</p>
            {user.bio && <p className="mt-3 max-w-2xl whitespace-pre-wrap break-words">{user.bio}</p>}
            <p className="mt-3 flex flex-wrap items-center gap-4 text-sm">
              <Link href={`/u/${user.username}/followers`} className="py-1 hover:text-[var(--accent)]"><b>{access.followers}</b> <span className="text-muted">{access.followers === 1 ? "follower" : "followers"}</span></Link>
              <Link href={`/u/${user.username}/following`} className="py-1 hover:text-[var(--accent)]"><b>{access.following}</b> <span className="text-muted">following</span></Link>
              {access.follows_me && <span className="chip">Follows you</span>}
            </p>
            <div className="mt-4 flex flex-wrap items-start gap-3">
              {mine && (
                <>
                  <Link href="/settings" className="btn-ghost !py-2">Edit profile</Link>
                  <Link href="/settings/appearance" className="btn-primary !py-2">Customise</Link>
                  <Link href="/settings/privacy" className="btn-ghost !py-2">Privacy</Link>
                <Link href="/chest" className="btn-ghost !py-2">Chest{chestsLeft(user) > 0 && items.some((i) => i.rule === "chest" && !unlocked.has(i.id)) && ` (${chestsLeft(user)})`}</Link>
                </>
              )}
              {viewer && !mine && (
                <>
                  {(access.can_follow || access.status) && <FollowButton userId={user.id} status={access.status} />}
                  {access.can_message && <Link href={`/messages/${user.username}`} className="btn-primary !py-2"><Icon name="chat" className="size-4" />Message</Link>}
                </>
              )}
            </div>
            {viewer && !mine && <UserSafety userId={user.id} username={user.username} blocked={Boolean(block?.data)} />}
            {open && (
              <div className="mt-5">
                <XpBar xp={user.xp} level={user.level} />
                {mine && <Link href="/xp" className="mt-2 inline-block text-sm text-[var(--accent)]">XP history and rewards →</Link>}
              </div>
            )}
          </div>
        </div>
      </CardFrame>

      {open && (
        <nav aria-label="Profile sections" className="tabs mt-5">
          {TABS.map(([id, label]) => (
            <Link key={id} href={`/u/${user.username}${id === "overview" ? "" : `?tab=${id}`}`} scroll={false} aria-current={tab === id ? "page" : undefined}
              className="tab aria-[current=page]:!text-[var(--accent)]">{label}</Link>
          ))}
        </nav>
      )}
      {body}
    </div>
  );
}
