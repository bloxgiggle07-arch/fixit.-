import FollowPage from "@/components/FollowPage";

export const metadata = { title: "Followers" };

export default async function Page({ params, searchParams }: {
  params: Promise<{ username: string }>; searchParams: Promise<{ q?: string; page?: string }>;
}) {
  return <FollowPage kind="followers" {...await params} {...await searchParams} />;
}
