import { test, expect } from '@playwright/test';
import { createTRPCClient, httpBatchLink } from '@trpc/client';
import superjson from 'superjson';
import type { AppRouter } from '../server/api/root';
const client = () =>
  createTRPCClient<AppRouter>({
    links: [httpBatchLink({ url: 'http://127.0.0.1:3010/api/trpc', transformer: superjson })],
  });
test('discovery searches by title, filters by genre, and sorts', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Interstellar', exact: true })).toBeVisible();
  await expect(page.locator('.movie-card')).toHaveCount(12);
  await page.getByLabel('Sort films').selectOption('title');
  await expect(page.locator('.movie-card h3').first()).toHaveText('Back to the Future');
  await page.getByLabel('Filter by genre').selectOption('16');
  await expect(page.locator('.movie-card')).toHaveCount(1);
  await expect(page.locator('.movie-card h3')).toHaveText('Spirited Away');
  await page.getByLabel('Filter by genre').selectOption('0');
  await page.getByLabel('Search films by title').fill('Interstellar');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.locator('.movie-card')).toHaveCount(1);
  await page.locator('.movie-card h3').click();
  await expect(page.getByRole('heading', { name: 'Interstellar', exact: true })).toBeVisible();
  await expect(page.getByText('169 min', { exact: true })).toBeVisible();
  await expect(page.getByText('Christopher Nolan', { exact: true })).toBeVisible();
});
test('reviews search, public profiles, and private relationship lists', async ({ page }) => {
  await page.goto('/reviews');
  await expect(page.locator('.review-card')).toHaveCount(6);
  await page.getByLabel('Search reviews by movie or reviewer').fill('mayachen');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.locator('.review-card')).toHaveCount(2);
  await page.locator('.review-author').first().click();
  await expect(page.getByRole('heading', { name: 'Maya Chen' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Following/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Followers/ })).toHaveCount(0);
  await page.getByRole('button', { name: /Watchlist/ }).click();
  await expect(page.locator('.movie-card')).toHaveCount(2);
});
test('read-only preview never accepts unauthenticated writes or fabricates auth', async () => {
  const api = client();
  const me = await api.auth.me.query();
  expect(me).toEqual({ profile: null, configured: false });
  await expect(
    api.community.setStatus.mutate({ movieId: 157336, status: 'watched' }),
  ).rejects.toThrow(/Connect Supabase/);
  await expect(
    api.community.saveReview.mutate({
      movieId: 157336,
      rating: 5,
      content: 'This should never persist.',
    }),
  ).rejects.toThrow(/Connect Supabase/);
  await expect(
    api.community.setFollow.mutate({ id: '11111111-1111-4111-8111-111111111111', following: true }),
  ).rejects.toThrow(/Connect Supabase/);
  const relationships = await api.community.myFollows.query();
  expect(relationships).toEqual({ following: [], followers: [] });
  const profile = await api.community.profile.query({ id: '11111111-1111-4111-8111-111111111111' });
  expect(Object.keys(profile).sort()).toEqual([
    'bio',
    'createdAt',
    'displayName',
    'id',
    'username',
  ]);
  await expect(
    api.movies.browse.query({ query: '', genre: 0, sort: 'popular', page: -1 }),
  ).rejects.toThrow();
});
test('mobile discovery stays within the viewport and login explains configuration', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('.movie-card')).toHaveCount(12);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('link', { name: 'Log in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeDisabled();
  await expect(page.getByText(/read-only preview/)).toBeVisible();
});
