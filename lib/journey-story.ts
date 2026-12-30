import {
  Award,
  BadgeCheck,
  BookOpen,
  Bot,
  BrainCircuit,
  Castle,
  Code2,
  GraduationCap,
  MapPin,
  Sparkles,
  Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { journey } from '@/lib/portfolio-data'

/* One outcome worth reading from across the room: `value` large, `label` finishing the phrase. */
export type Result = { value: string; label: string }

export type JourneyStep = {
  id: string
  date: string
  role: string
  short?: string // its name where there is little room, if `role` is too long for that
  company: string
  summary: string
  icon: LucideIcon
  details?: string[]
  results?: Result[]
  ai?: string[] // the AI concepts and tools of a job, and nothing else it used
}

const earlyJourney: JourneyStep[] = [
  {
    id: 'beginning',
    date: '2002',
    role: 'The Beginning',
    company: 'Chennai, Tamil Nadu',
    summary:
      'Born in Chennai, Tamil Nadu, where an explorer\u2019s journey of curiosity and learning begins.',
    icon: MapPin,
  },
  {
    id: 'foundation',
    date: '2018',
    role: 'Foundation Years',
    company: 'SSLC · 86.6%',
    summary:
      'I completed SSLC with 86.6%, laying a strong academic foundation as my interest in technology grew.',
    icon: GraduationCap,
  },
  {
    id: 'higher-secondary',
    date: '2020',
    role: 'Higher Secondary',
    company: 'Science stream',
    summary: 'Computer Science was the first torch: it lit a passion for programming.',
    icon: Code2,
  },
  {
    id: 'engineering',
    date: '2020 — 2024',
    role: 'Engineering Journey',
    company: 'Panimalar Engineering College',
    summary: 'Through the gates of a B.E. in ECE, I discovered a love for software development.',
    icon: BrainCircuit,
  },
  {
    id: 'innovation',
    date: '2022',
    role: 'First Innovation',
    company: 'M.A.I.D · Arduino',
    summary: 'I forged a cleaning robot, my first taste of bringing ideas to life.',
    icon: Bot,
  },
  {
    id: 'skills',
    date: '2023',
    role: 'Skill Development',
    company: 'Projects and practice',
    summary: 'I mastered languages and frameworks by braving practical projects.',
    icon: Sparkles,
  },
  {
    id: 'graduate',
    date: '2024',
    role: 'Professional Ready',
    company: 'Graduated · 8.78 CGPA',
    summary: 'With the trials passed, I was ready to contribute to innovative software solutions.',
    details: [
      'Completed a B.E. in ECE at Panimalar Engineering College, 2020 to 2024, with 8.78 CGPA.',
      'Created M.A.I.D, a cleaning robot built on Arduino, in 2022.',
      'Mastered languages and frameworks through practical projects in 2023.',
    ],
    icon: GraduationCap,
  },
]

/* What happened between and during the jobs, each filed after the job it came in. */
const milestones: Record<string, JourneyStep[]> = {
  trainee: [
    {
      id: 'award',
      date: '2025',
      role: 'Emerging Star Award',
      company: 'Synergech Technologies',
      summary: 'The guild honoured me in my first year as a full-time engineer.',
      icon: Award,
    },
  ],
  associate: [
    {
      id: 'courses',
      date: 'June 2026 — July 2026',
      role: 'Four Anthropic Courses',
      company: 'Anthropic',
      summary:
        'Claude Code in Action, Building with the Claude API, Introduction to Agent Skills, and Introduction to Model Context Protocol.',
      results: [
        { value: 'Code', label: 'Claude Code in Action' },
        { value: 'API', label: 'Building with the Claude API' },
        { value: 'MCP', label: 'Introduction to Model Context Protocol' },
        { value: 'Skills', label: 'Introduction to Agent Skills' },
      ],
      icon: BookOpen,
    },
    {
      id: 'summit',
      date: 'August 2026',
      role: 'Cloud Native Summit Kerala',
      company: 'Kochi',
      summary:
        'I carried the banner of Synergech, a Silver Sponsor, at a summit of around 800 attendees.',
      icon: Users,
    },
    {
      id: 'azure',
      date: 'November 2026',
      role: 'Azure AI Apps and Agents Developer Associate',
      short: 'Azure AI-103 Certified',
      company: 'Microsoft Certified · AI-103',
      summary: 'A seal of mastery in Agents, RAG and multi-agent workflows on Azure AI Foundry.',
      icon: BadgeCheck,
    },
  ],
}

export const journeyStory: JourneyStep[] = [
  ...earlyJourney,
  ...[...journey].reverse().flatMap((item) => [
    {
      id: item.id,
      date: item.date,
      role: item.role,
      company: item.company,
      summary: item.summary,
      details: item.details,
      results: item.results,
      ai: item.ai,
      icon: BrainCircuit,
    },
    ...(milestones[item.id] ?? []),
  ]),
  {
    id: 'future',
    date: 'Future',
    role: 'The Road Ahead',
    company: 'Still building. Still learning.',
    summary: 'Today\u2019s temple becomes tomorrow\u2019s trailhead.',
    icon: Castle,
  },
]
