import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { BackLink } from '@/components/back-link'
import { ContributionHeatmap } from '@/components/contribution-heatmap'
import { LanguageBar } from '@/components/language-bar'
import { GithubRepos } from '@/components/github-repos'
import { contactInfo } from '@/lib/portfolio-data'
import { getGithubDashboard } from '@/lib/github'

export const metadata = {
  title: 'GitHub — Rajnish J',
  description: 'Public commits, quantified — a live pull from Rajnish J’s GitHub profile.',
}

const days = (count: number) => `day${count === 1 ? '' : 's'}`

export default async function GithubPage() {
  const stats = await getGithubDashboard('Rajnish-J')

  const headline = stats && [
    { label: 'Contributions', value: stats.totalContributions, note: 'last 12 months' },
    {
      label: 'Current streak',
      value: stats.streak.current,
      note: `${days(stats.streak.current)} in a row`,
      accent: true,
    },
    {
      label: 'Longest streak',
      value: stats.streak.longest,
      note: `${days(stats.streak.longest)} in a row`,
    },
    { label: 'Public repos', value: stats.publicRepoCount, note: 'and counting' },
    { label: 'Stars earned', value: stats.totalStars, note: 'across them all' },
  ]
  const activity =
    stats &&
    ([
      ['Commits', stats.activity.commits],
      ['Pull requests', stats.activity.pullRequests],
      ['Issues', stats.activity.issues],
      ['Reviews', stats.activity.reviews],
      ['Repos touched', stats.activity.repositoriesContributedTo],
    ] as const)

  return (
    <main>
      <SiteHeader />
      <section className="subpage-hero gh-hero section-wrap">
        <p className="eyebrow">Public commits, quantified</p>
        <BackLink href="/" label="Back home" />
        <h1>
          The honest <em>signal.</em>
        </h1>
        <p className="subpage-lede">
          A dashboard pulled live from {contactInfo.githubHandle} — the public slice of it, anyway.
        </p>
        {stats && (
          <p className="profile-caption">
            {stats.profile.followers} followers · {stats.profile.following} following · Building in
            public since {stats.profile.memberSince}
          </p>
        )}
        <a className="text-link" href={contactInfo.githubUrl} target="_blank" rel="noreferrer">
          View full profile on GitHub <ArrowUpRight size={16} />
        </a>
      </section>

      {stats && headline && activity ? (
        <div className="gh-board section-wrap">
          <dl className="gh-strip">
            {headline.map((item) => (
              <div className={item.accent ? 'is-accent' : undefined} key={item.label}>
                <dt>{item.label}</dt>
                <dd>
                  {item.value.toLocaleString('en-US')} <small>{item.note}</small>
                </dd>
              </div>
            ))}
          </dl>

          <section className="gh-card">
            <header>
              <h2>Past 12 months</h2>
              <p>
                {stats.totalContributions === 0
                  ? 'Quiet on the public graph — most of my day-to-day work lives in private and enterprise repos.'
                  : 'Commits, pull requests, reviews, and issues across every repo I’ve touched.'}
              </p>
            </header>
            <ContributionHeatmap weeks={stats.weeks} />
            <dl className="gh-activity">
              {activity.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value.toLocaleString('en-US')}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="gh-card">
            <header>
              <h2>Languages</h2>
              <p>Weighted by bytes across my public repositories.</p>
            </header>
            <LanguageBar languages={stats.languages} />
          </section>

          <div className="gh-columns">
            {stats.recentRepos.length > 0 && (
              <section className="gh-card">
                <header>
                  <h2>Actively working on</h2>
                  <p>Most commits in the last 12 months.</p>
                </header>
                <GithubRepos repos={stats.recentRepos} />
              </section>
            )}
            <section className="gh-card">
              <header>
                <h2>Repos worth a look</h2>
                <p>Featured on my profile.</p>
              </header>
              <GithubRepos repos={stats.topRepos} />
            </section>
          </div>
        </div>
      ) : (
        <section className="section-wrap section-block-tight">
          <p className="section-intro">
            GitHub stats aren&apos;t available right now.{' '}
            <a className="text-link" href={contactInfo.githubUrl} target="_blank" rel="noreferrer">
              View the profile directly <ArrowUpRight size={16} />
            </a>
          </p>
        </section>
      )}

      <SiteFooter>
        <Link href="/builds">
          See the builds <ArrowUpRight size={15} />
        </Link>
      </SiteFooter>
    </main>
  )
}
