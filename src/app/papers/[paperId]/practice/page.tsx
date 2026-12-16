import { Player } from "@/features/practice/components";
export default async function Page({
  params,
  searchParams,
}: {
  searchParams: Promise<{ question?: string }>;
  params: Promise<{ paperId: string }>;
}) {
  const { paperId } = await params;
  const { question } = await searchParams;
  return <Player paperId={paperId} questionId={question} />;
}
