import FollowPage from "@/components/FollowPage";

export const metadata = { title: "Following" };

export default async function Page({ params, searchParams }: {
  params: Promise<{ username: string }>; searchParams: Promise<{ q?: string; page?: string }>;
}) {
  return <FollowPage kind="following" {...await params} {...await searchParams} />;
}
