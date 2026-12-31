import type { ReactNode } from 'react'
import localFont from 'next/font/local'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowUpRight } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { BackLink } from '@/components/back-link'
import { PopIn } from '@/components/pop-in'
import { BuildIndex } from '@/components/build-index'
import { ContributionCounter } from '@/components/contribution-counter'
import { FocusList } from '@/components/focus-list'
import { StackingCards } from '@/components/stacking-cards'
import { ToolBadge } from '@/components/tool-badge'
import { TracingBeam } from '@/components/ui/tracing-beam'
import { stackIcon } from '@/lib/stack-icons'
import {
  familyOf,
  mainProjects,
  numberOf,
  parentOf,
  projects,
  type Point,
  type Project,
} from '@/lib/projects'

/* the accent beside Poppins, kept to the motto and the number of the contributions */
const serif = localFont({
  src: '../../journey/fonts/instrument-serif-italic-latin.woff2',
  style: 'italic',
  variable: '--font-build-serif',
})

function Points({ items }: { items: Point[] }) {
  return (
    <ul className="build-points build-cards">
      {items.map((item, index) => (
        <PopIn as="li" key={item.title ?? item.text} delay={(index % 2) * 0.06}>
          {item.title && <h3>{item.title}</h3>}
          <p>{item.text}</p>
        </PopIn>
      ))}
    </ul>
  )
}

const paragraphs = (texts: string[]) =>
  texts.map((text) => (
    <PopIn as="p" key={text}>
      {text}
    </PopIn>
  ))

/* The page in reading order. What a project has no data for is left out, of the index too. */
function sectionsOf(project: Project) {
  const sections: { id: string; label: string; body: ReactNode }[] = [
    { id: 'overview', label: 'Overview', body: paragraphs(project.overview) },
  ]
  const add = (id: string, label: string, data: unknown, body: ReactNode) => {
    if (data) sections.push({ id, label, body })
  }
  add('problem', 'The problem', project.problem, paragraphs(project.problem ?? []))
  add('audience', 'Who it is for', project.audience, <FocusList items={project.audience ?? []} />)
  add(
    'features',
    'What it offers',
    project.features,
    <StackingCards items={project.features ?? []} />,
  )
  add(
    'contribution',
    'My contribution',
    true,
    <ContributionCounter items={project.contributions} />,
  )
  add(
    'highlights',
    'Engineering highlights',
    project.highlights,
    <Points items={project.highlights ?? []} />,
  )
  add('outcome', 'Outcome', true, paragraphs(project.outcome ?? [project.impact]))
  add(
    'takeaways',
    'Key takeaways',
    project.takeaways,
    <ul className="build-takeaways">
      {project.takeaways?.map((item) => (
        <PopIn as="li" key={item}>
          {item}
        </PopIn>
      ))}
    </ul>,
  )
  add(
    'stack',
    'Tech stack',
    true,
    <dl className="build-stack">
      {(project.techStack ?? [{ area: 'Built with', items: project.stack }]).map((group) => (
        <PopIn key={group.area}>
          <dt>{group.area}</dt>
          <dd className="tool-pills">
            {group.items.map((item) => {
              const icon = stackIcon(item)
              return (
                <span key={item}>
                  {icon && <ToolBadge image={icon} />}
                  <span className="tool-name">{item}</span>
                </span>
              )
            })}
          </dd>
        </PopIn>
      ))}
    </dl>,
  )
  return sections
}

export function generateStaticParams() {
  return projects.map((project) => ({ slug: project.slug }))
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const project = projects.find((item) => item.slug === slug)
  return project
    ? { title: `${project.title} — Rajnish J`, description: project.summary }
    : { title: 'Builds — Rajnish J' }
}
export default async function BuildPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const project = projects.find((item) => item.slug === slug)
  if (!project) notFound()
  const [name, subtitle] = project.title.split(' — ')
  const parent = parentOf(project)
  const family = familyOf(project.slug)
  const sections = sectionsOf(project)
  const index = sections.map(({ id, label }) => ({ id, label }))
  if (family.length > 0) index.push({ id: 'family', label: 'Products in this family' })
  const next = projects[(projects.indexOf(project) + 1) % projects.length]
  return (
    <main>
      <SiteHeader />
      <article className={`article-page build-page section-wrap ${serif.variable}`}>
        <p className="eyebrow">
          {mainProjects.includes(project) && `${numberOf(project)} · `}
          {project.kind}
        </p>
        <BackLink href="/builds" label="Back to builds" />
        <h1>
          {name}
          {subtitle && <em>{subtitle}</em>}
        </h1>
        {parent && (
          <p className="build-parent">
            Part of <Link href={`/builds/${parent.slug}`}>{parent.title}</Link>
          </p>
        )}
        <p className="article-lede">{project.summary}</p>
        {project.links && (
          <div className="build-links">
            {project.links.map((link) => (
              <a
                className="text-link"
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noreferrer"
              >
                {link.label} <ArrowUpRight size={15} />
              </a>
            ))}
          </div>
        )}
        {project.facts && (
          <dl className="build-facts">
            {project.facts.map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}
        <TracingBeam className="max-w-none">
          <div className="build-layout">
            <BuildIndex sections={index} />
            <div className="build-body">
              {project.motto && (
                <div className="build-motto">
                  <PopIn as="blockquote">{project.motto}</PopIn>
                </div>
              )}
              {sections.map((section) => (
                <section key={section.id} id={section.id}>
                  <PopIn as="h2">{section.label}</PopIn>
                  {section.body}
                </section>
              ))}
              {family.length > 0 && (
                <section id="family">
                  <PopIn as="h2">Products in this family</PopIn>
                  <div className="build-family">
                    {family.map((member) => (
                      <PopIn key={member.slug}>
                        <Link href={`/builds/${member.slug}`}>
                          <h3>
                            {member.title} <ArrowUpRight size={17} aria-hidden="true" />
                          </h3>
                          <p>{member.summary}</p>
                        </Link>
                      </PopIn>
                    ))}
                  </div>
                </section>
              )}
              <Link className="build-next" href={`/builds/${next.slug}`}>
                <span className="eyebrow">Next build</span>
                <strong>
                  {next.title} <ArrowUpRight size={20} aria-hidden="true" />
                </strong>
              </Link>
            </div>
          </div>
        </TracingBeam>
      </article>
      <SiteFooter>
        <Link href="/builds">
          All builds <ArrowUpRight size={15} />
        </Link>
      </SiteFooter>
    </main>
  )
}
