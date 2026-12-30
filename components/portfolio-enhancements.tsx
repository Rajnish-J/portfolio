'use client'

import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  Brain,
  Cloud,
  Code2,
  Database,
  GitBranch,
  LayoutGrid,
  Send,
  Server,
  ShieldCheck,
} from 'lucide-react'
import { contactInfo } from '@/lib/portfolio-data'
import SkillDots from '@/components/skill-dots'

export const socialLinks = [
  ['LinkedIn', contactInfo.linkedinUrl, 'in', Send],
  ['GitHub', contactInfo.githubUrl, 'gh', GitBranch],
  ['Instagram', 'https://instagram.com/_rajnish_07', 'ig', null],
  ['LeetCode', 'https://leetcode.com/u/Rajnish_2002', 'lc', Code2],
  ['X', 'https://x.com/RAJNISH65432447', 'x', Send],
] as const

const PHRASES = ['agentic tools.', 'AI systems.', 'real products.']

function InstagramMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="17"
      height="17"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.6" cy="6.5" r=".8" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function SocialLinks({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? 'social-links compact' : 'social-links'}>
      {socialLinks.map(([label, href, mark, Icon]) => (
        <a
          key={label}
          href={href}
          target="_blank"
          rel="noreferrer"
          aria-label={label}
          title={`Open ${label}`}
        >
          <span className="social-mark">
            {label === 'Instagram' ? (
              <InstagramMark />
            ) : Icon ? (
              <Icon size={compact ? 15 : 17} />
            ) : (
              mark
            )}
          </span>
          <span>{compact ? '' : label}</span>
        </a>
      ))}
    </div>
  )
}

export function TypewriterHeadline() {
  const [phraseIndex, setPhraseIndex] = useState(0)
  const [text, setText] = useState('')
  const [deleting, setDeleting] = useState(false)
  const phrase = PHRASES[phraseIndex]
  const paused = !deleting && text === phrase
  useEffect(() => {
    if (!deleting && text === phrase) {
      const hold = window.setTimeout(() => {
        setDeleting(true)
      }, 1200)
      return () => window.clearTimeout(hold)
    }
    if (deleting && text === '') {
      // Timer-driven state transition (advance to the next phrase), not a derivable value —
      // there's no pure computation for "should we start typing the next phrase now".
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDeleting(false)
      setPhraseIndex((index) => (index + 1) % PHRASES.length)
      return
    }
    const timer = window.setTimeout(
      () => setText(deleting ? phrase.slice(0, text.length - 1) : phrase.slice(0, text.length + 1)),
      deleting ? 48 : 86,
    )
    return () => window.clearTimeout(timer)
  }, [deleting, phrase, phraseIndex, text])
  return (
    <h1>
      I build
      <br />
      <em className="typewriter-word">
        {text}
        <span
          className={paused ? 'typewriter-caret is-blinking' : 'typewriter-caret'}
          aria-hidden="true"
        />
      </em>
    </h1>
  )
}

const TIERS = { 3: 'core', 2: 'working', 1: 'familiar' } as const

/* `image` is a file in public/toolkit: the tool's own logo, or a drawing where it has none. */
function SkillBadge({ image }: { image: string }) {
  return (
    <span className="tool-badge">
      <img src={`/toolkit/${image}.svg`} alt="" width={22} height={22} loading="lazy" />
    </span>
  )
}

export function Toolkit() {
  const groups = [
    [
      'Languages',
      'The building blocks, day to day',
      Code2,
      [
        ['Python', 3, 'python'],
        ['TypeScript', 3, 'typescript'],
        ['JavaScript', 2, 'javascript'],
        ['Java', 2, 'java'],
        ['Go', 1, 'go'],
      ],
    ],
    [
      'Frontend',
      'Interfaces people actually enjoy using',
      LayoutGrid,
      [
        ['React.js', 3, 'react'],
        ['Next.js', 3, 'nextjs'],
        ['Tailwind CSS', 3, 'tailwindcss'],
      ],
    ],
    [
      'Backend',
      'Designing systems that last',
      Server,
      [
        ['FastAPI', 3, 'fastapi'],
        ['Spring Boot', 2, 'spring-boot'],
        ['REST APIs', 3, 'rest-apis'],
        ['WebSockets', 1, 'websockets'],
        ['Microservices', 2, 'microservices'],
      ],
    ],
    [
      'AI',
      'Building intelligent, agentic workflows',
      Brain,
      [
        ['Azure AI Foundry', 3, 'azure-ai-foundry'],
        ['Azure OpenAI', 3, 'azure-openai'],
        ['LangChain', 2, 'langchain'],
        ['LangGraph', 2, 'langgraph'],
        ['RAG', 3, 'rag'],
        ['MCP', 2, 'mcp'],
        ['AI SDK', 2, 'ai-sdk'],
        ['Claude Code', 3, 'claude-code'],
        ['GitHub Copilot', 2, 'github-copilot'],
        ['Prompt Engineering', 3, 'prompt-engineering'],
        ['AI Agents', 3, 'ai-agents'],
      ],
    ],
    [
      'Infrastructure',
      'Shipping it and keeping it healthy',
      Cloud,
      [
        ['OpenTofu', 3, 'opentofu'],
        ['Terraform', 2, 'terraform'],
        ['GitHub Actions', 2, 'github-actions'],
        ['Docker', 2, 'docker'],
        ['Git', 3, 'git'],
      ],
    ],
    [
      'Database',
      'Where the state actually lives',
      Database,
      [
        ['PostgreSQL', 3, 'postgresql'],
        ['MySQL', 2, 'mysql'],
        ['NeonDB', 2, 'neon'],
      ],
    ],
    [
      'Architecture',
      'The patterns that hold enterprise systems together',
      ShieldCheck,
      [
        ['RBAC', 3, 'rbac'],
        ['Authentication', 3, 'authentication'],
        ['Authorization', 2, 'authorization'],
        ['Caching', 2, 'caching'],
        ['Multi-Tenant Systems', 2, 'multi-tenant-systems'],
        ['System Design', 3, 'system-design'],
      ],
    ],
  ] as const
  return (
    <>
      <div className="toolkit-legend">
        {([3, 2, 1] as const).map((tier) => (
          <span key={tier}>
            <SkillDots level={tier} /> {TIERS[tier]}
          </span>
        ))}
      </div>
      <div className="toolkit-grid">
        {groups.map(([title, description, Icon, items], index) => (
          <article className={`toolkit-card toolkit-${index}`} key={title}>
            <Icon className="toolkit-watermark" aria-hidden="true" />
            <div className="toolkit-card-header">
              <div className="toolkit-icon">
                <Icon size={18} />
              </div>
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
            <div className="tool-pills">
              {items.map(([item, tier, image]) => (
                <span key={item} title={`${item} — ${TIERS[tier]}`}>
                  <SkillBadge image={image} />
                  <span className="tool-name">{item}</span>
                  <SkillDots level={tier} />
                </span>
              ))}
            </div>
          </article>
        ))}
      </div>
    </>
  )
}

export function FloatingRole() {
  return (
    <div className="floating-role" aria-label="Software Engineer">
      <span className="status-dot" /> Software Engineer
    </div>
  )
}
export function ThemeAwareSocials() {
  return <SocialLinks compact />
}
export function DownloadIndividual({ href, label }: { href: string; label: string }) {
  return (
    <a className="document-individual" href={href} download>
      {label}
      <ArrowUpRight size={14} />
    </a>
  )
}
