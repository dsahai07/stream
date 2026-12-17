import { notFound } from "next/navigation";
import { TitleDetails } from "@/components/title-details";
export default async function TitlePage({
  params,
}: {
  params: Promise<{ type: string; id: string }>;
}) {
  const { type, id } = await params;
  if (!["movie", "tv"].includes(type) || !/^\d+$/.test(id) || Number(id) < 1)
    notFound();
  return (
    <TitleDetails
      key={`${type}:${id}`}
      type={type as "movie" | "tv"}
      id={Number(id)}
    />
  );
}
