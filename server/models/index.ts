import { z } from 'zod';
export const movieSchema = z.object({
  id: z.number().int().positive(),
  title: z.string(),
  overview: z.string(),
  posterPath: z.string().nullable(),
  backdropPath: z.string().nullable(),
  releaseDate: z.string(),
  rating: z.number(),
  voteCount: z.number(),
  runtime: z.number().nullable(),
  genres: z.array(z.object({ id: z.number(), name: z.string() })),
  tagline: z.string().optional(),
  director: z.string().optional(),
  cast: z.array(z.string()).optional(),
  watchedCount: z.number().default(0),
});
export type Movie = z.infer<typeof movieSchema>;
export type Profile = {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  createdAt: string;
};
export type Review = {
  id: string;
  userId: string;
  movieId: number;
  rating: number;
  content: string;
  createdAt: string;
  author: Profile;
  movie: Movie;
};
export type LibraryEntry = {
  userId: string;
  movieId: number;
  status: 'want_to_watch' | 'watched';
  personalRating: number | null;
  addedAt: string;
  movie: Movie;
};
export const pageInput = z.number().int().min(1).max(500).default(1);
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(24)
  .regex(/^[a-z0-9_]+$/, 'Use 3-24 letters, numbers, or underscores.');
export const movieIdSchema = z.number().int().positive();
export const sortSchema = z.enum(['popular', 'rating', 'watched', 'title', 'release']);
export type MovieSort = z.infer<typeof sortSchema>;
