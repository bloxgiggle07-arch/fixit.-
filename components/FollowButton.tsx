import ActionButton from "./ActionButton";
import { follow, unfollow } from "@/app/actions/follow";

export default function FollowButton({ userId, status }: { userId: string; status: string | null }) {
  return status ? (
    <ActionButton action={unfollow.bind(null, userId)}>{status === "pending" ? "Cancel request" : "Unfollow"}</ActionButton>
  ) : (
    <ActionButton action={follow.bind(null, userId)}>＋ Follow</ActionButton>
  );
}
