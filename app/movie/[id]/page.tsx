import { notFound } from 'next/navigation';
import { MovieDetail } from '@/components/movie-detail';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const number = Number(id);
  if (!Number.isInteger(number) || number <= 0) notFound();
  return <MovieDetail id={number} />;
}
