'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import type { ProjectCard } from '@/lib/projects'
import { TracingBeam } from '@/components/ui/tracing-beam'
import { WorkTabs, type WorkFilterValue } from '@/components/work-tabs'

export function WorkFilter({ projects }: { projects: ProjectCard[] }) {
  const [filter, setFilter] = useState<WorkFilterValue>('all')
  const visible = projects.filter((project) => filter === 'all' || project.category === filter)
  return (
    <>
      <WorkTabs value={filter} onChange={setFilter} allLabel="All builds" />
      <TracingBeam className="max-w-none">
        <div className="case-list">
          {visible.map((project) => (
            <article className="case-study" key={project.slug} id={project.slug}>
              <div className="case-index">{project.number}</div>
              <div className="case-content">
                <p className="project-kind">{project.kind}</p>
                <h2>
                  <Link href={`/builds/${project.slug}`}>{project.title}</Link>
                </h2>
                <p className="case-meta">
                  {project.timeline && <span>{project.timeline}</span>}
                  {project.role && <span>{project.role}</span>}
                </p>
                <p className="case-summary">{project.summary}</p>
                <Link
                  className="text-link"
                  href={`/builds/${project.slug}`}
                  aria-label={`Open build: ${project.title}`}
                >
                  Open build <ArrowUpRight size={15} />
                </Link>
                {project.family.length > 0 && (
                  <div className="case-family">
                    <p className="eyebrow">Products in this family</p>
                    <ul>
                      {project.family.map((member) => (
                        <li key={member.slug} id={member.slug}>
                          <Link href={`/builds/${member.slug}`}>
                            <strong>{member.title}</strong>
                            <span>
                              {[member.kind.replace('Office work — ', ''), member.timeline]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                            <ArrowUpRight size={15} aria-hidden="true" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      </TracingBeam>
    </>
  )
}
