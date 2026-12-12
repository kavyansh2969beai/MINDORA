export const OVERVIEW_PILLARS = [
  {
    id: 'workspace',
    label: 'Unified Study Workspace',
    eyebrow: 'Notes · Tasks · Calendar',
    title: 'Replace scattered tabs with one calm academic rhythm.',
    description:
      'Write structured notes on lined, grid, or dotted paper, link upcoming deadlines to your calendar, and track project milestones without leaving your study flow.',
    highlights: [
      'Lined, grid, and dotted paper notebooks with PDF & TXT export',
      'Task checklists synced directly with your monthly calendar',
      'Project progress tracking across Planning, In Progress, and Completed',
    ],
    preview: {
      header: 'Notebook & Schedule',
      badge: 'Synced',
      rows: [
        { title: 'Operating Systems — Deadlocks', meta: 'Dotted paper · Export ready', status: 'Notes' },
        { title: 'DBMS Lab Report Submission', meta: 'Due tomorrow · 5:00 PM', status: 'Calendar' },
        { title: 'Distributed Cache Prototype', meta: 'In Progress · 75% complete', status: 'Project' },
      ],
    },
  },
  {
    id: 'collaboration',
    label: 'Peer-First Collaboration',
    eyebrow: 'Chats · Communities · Resource Hub',
    title: 'Turn solo exam prep into shared momentum.',
    description:
      'Join subject-focused communities, message classmates in real time with study file attachments, and exchange verified PDFs, slides, and question papers.',
    highlights: [
      'Subject communities for AI/ML, DSA, Web Dev, Databases & Exam Prep',
      'Direct real-time chats supporting PDFs, slides, and image attachments',
      'In-browser resource previews, downloads, and helpfulness likes',
    ],
    preview: {
      header: 'CS & Algorithms Circle',
      badge: 'Live peers',
      rows: [
        { title: 'Graph Traversal Cheat Sheet.pdf', meta: 'Shared in Resource Hub · +20 XP', status: 'Resource' },
        { title: 'Aarav joined Study & Exam Prep', meta: '3 new replies on Dynamic Programming', status: 'Community' },
        { title: 'Direct chat with Maya', meta: 'Attached: Midterm_Solutions.pdf', status: 'Chat' },
      ],
    },
  },
  {
    id: 'intelligence',
    label: 'Guided Growth & AI',
    eyebrow: 'AI Study Assistant · XP & Levels',
    title: 'Clear every blocker and get rewarded for helping others.',
    description:
      'Ask the AI Study Assistant to clarify tough concepts or debug tricky code, while earning XP for sharing quality study materials with your community.',
    highlights: [
      'Instant concept explanations, code debugging, and structured summaries',
      'Earn +20 XP per uploaded resource and +5 XP for detailed descriptions',
      'Advance from Beginner to Master Scholar on the community leaderboard',
    ],
    preview: {
      header: 'AI Assistant & Scholar XP',
      badge: 'Level 5 · Scholar',
      rows: [
        { title: 'Explain Dijkstra vs Bellman-Ford', meta: 'Structured comparison + complexity notes', status: 'AI Help' },
        { title: 'Uploaded CS301 Question Bank', meta: '+25 XP earned (with detailed summary)', status: 'XP' },
        { title: '1,180 / 2,000 XP to Master Scholar', meta: 'Top 5 contributor this semester', status: 'Rank' },
      ],
    },
  },
]

export const FEATURES = [
  {
    number: '01',
    icon: 'chats',
    title: 'Collaborative Chats',
    category: 'Connect',
    tone: 'sea',
    description:
      'Message fellow students in real time, manage friend requests, and exchange PDFs, slides, or images right inside your conversation.',
    detail: 'Real-time Socket.io messaging · 10 MB file sharing',
  },
  {
    number: '02',
    icon: 'communities',
    title: 'Communities',
    category: 'Connect',
    tone: 'sea',
    description:
      'Join subject-based student communities, publish study posts with attachments, and discuss challenging coursework with peers.',
    detail: 'Topic channels · Peer threads & comments',
  },
  {
    number: '03',
    icon: 'assistant',
    title: 'AI Study Assistant',
    category: 'Learn',
    tone: 'purple',
    description:
      'Break down complex theories into plain language, debug code snippets, and turn dense topics into structured study notes.',
    detail: 'Concept clarity · Code debugging · Study help',
  },
  {
    number: '04',
    icon: 'resources',
    title: 'Resource Hub',
    category: 'Share',
    tone: 'accent',
    description:
      'Upload, search, preview, and download curated lecture notes, reference decks, and past question papers across subjects.',
    detail: 'PDF, DOC, PPT & image previews · Instant download',
  },
  {
    number: '05',
    icon: 'notes',
    title: 'Smart Notes',
    category: 'Organize',
    tone: 'accent',
    description:
      'Capture class ideas in calm, distraction-free notebooks with lined, grid, or dotted paper styles and clean PDF or TXT export.',
    detail: '3 paper styles · Clean PDF & TXT export',
  },
  {
    number: '06',
    icon: 'projects',
    title: 'Project Management',
    category: 'Organize',
    tone: 'success',
    description:
      'Plan academic assignments and personal builds clearly across Planning, In Progress, and Completed stages with live progress tracking.',
    detail: 'Status filters · Milestone progress bars',
  },
  {
    number: '07',
    icon: 'tasks',
    title: 'Task Management',
    category: 'Organize',
    tone: 'success',
    description:
      'Keep daily academic responsibilities visible, prioritize upcoming coursework, and check off completed study tasks effortlessly.',
    detail: 'Quick add · Completion & due tracking',
  },
  {
    number: '08',
    icon: 'calendar',
    title: 'Calendar',
    category: 'Organize',
    tone: 'sea',
    description:
      'View deadlines across your month and day agenda so exams, submissions, and study blocks never catch you off guard.',
    detail: 'Monthly grid · Daily deadline view',
  },
  {
    number: '09',
    icon: 'trophy',
    title: 'Gamification',
    category: 'Grow',
    tone: 'purple',
    description:
      'Earn XP whenever you share helpful materials and climb six ranks from Beginner to Master Scholar on the contributor leaderboard.',
    detail: '6 Scholar levels · Live XP leaderboard',
  },
]

export const JOURNEY_STEPS = [
  {
    number: '01',
    icon: 'user',
    title: 'Create an account',
    tag: 'Quick onboarding',
    description:
      'Sign up in seconds with your username and optional profile photo to open your personal Mindora study atelier.',
  },
  {
    number: '02',
    icon: 'chats',
    title: 'Connect with students',
    tag: 'Real-time chats',
    description:
      'Find classmates by username, send friend requests, and start real-time study conversations with file sharing.',
  },
  {
    number: '03',
    icon: 'communities',
    title: 'Join communities',
    tag: 'Subject circles',
    description:
      'Step into topic-focused student circles like AI & ML, Data Structures, Web Dev, or Exam Prep to learn together.',
  },
  {
    number: '04',
    icon: 'resources',
    title: 'Share resources',
    tag: 'Resource Hub + XP',
    description:
      'Upload helpful notes and past question papers, preview peer decks in-browser, and earn XP as you contribute.',
  },
  {
    number: '05',
    icon: 'projects',
    title: 'Collaborate on projects',
    tag: 'Projects & notebooks',
    description:
      'Track project milestones from Planning to Completed, manage tasks on your calendar, and structure paper notebooks.',
  },
  {
    number: '06',
    icon: 'award',
    title: 'Achieve academic goals',
    tag: 'AI + Scholar ranks',
    description:
      'Lean on the AI Study Assistant when concepts get tough and advance from Beginner to Master Scholar together.',
  },
]

export const COLLABORATION_SCENARIOS = [
  {
    id: 'communities',
    label: 'Communities & Discussions',
    icon: 'communities',
    eyebrow: 'Subject-focused circles',
    title: 'Ask once, learn from the whole circle.',
    description:
      'Inside Mindora Communities, students post course questions with attached notes or diagrams, exchange comments, and organize study threads by subject.',
    points: [
      'Filter by academic category or sort by newest activity',
      'Attach PDFs or reference images directly to community posts',
      'Discuss concepts openly with nested peer comments',
    ],
    mockup: {
      channel: 'Data Structures & Algorithms',
      members: '42 students active',
      postAuthor: 'Riya Sharma',
      postBadge: 'Knowledge Sharer',
      postTime: '14 mins ago',
      postBody:
        'Uploaded a visual walkthrough of Segment Trees vs Fenwick Trees before Friday’s lab quiz. Let me know if anyone wants the practice problems!',
      attachment: 'Segment_Trees_Visual_Notes.pdf · 1.8 MB',
      replies: [
        { author: 'Kabir', text: 'The range-update diagram on page 3 saved me—thank you!' },
        { author: 'Elena', text: 'Shared the past quiz paper in Resource Hub too.' },
      ],
    },
  },
  {
    id: 'resources',
    label: 'Shared Resource Hub',
    icon: 'resources',
    eyebrow: 'Curated library + XP',
    title: 'Every shared deck strengthens the whole cohort.',
    description:
      'Students upload PDFs, lecture slides, and question papers with clear descriptions. Peers preview files before downloading, upvote helpful uploads, and reward contributors with XP.',
    points: [
      'Preview PDFs, slides, and images cleanly before downloading',
      'Earn +20 XP on upload and +5 XP bonus for detailed summaries',
      'Track top student contributors on the live leaderboard',
    ],
    mockup: {
      channel: 'Resource Hub · Computer Networks',
      members: 'Leaderboard synced',
      postAuthor: 'Arjun Patel',
      postBadge: 'Level 5 · Scholar',
      postTime: '+25 XP earned',
      postBody:
        'TCP Congestion Control & Sliding Window Solved Question Papers (2022–2025) with step-by-step throughput derivations.',
      attachment: 'CN_Unit4_Solved_Papers.pdf · 48 downloads',
      replies: [
        { author: 'Leaderboard', text: '1. Arjun Patel — 1,420 XP · 2. Riya S. — 1,180 XP' },
        { author: 'Progress', text: '580 XP remaining to reach Master Scholar (Level 6)' },
      ],
    },
  },
  {
    id: 'chats-projects',
    label: 'Chats & Project Flow',
    icon: 'chats',
    eyebrow: 'Real-time sync',
    title: 'From quick study chats to completed semester builds.',
    description:
      'Pair direct peer chats with your Mindora Projects board and Calendar so teammates stay aligned on deliverables, files, and deadlines.',
    points: [
      'Send direct messages and study attachments in real time',
      'Track project status from Planning to In Progress and Completed',
      'Keep upcoming due dates anchored on your daily calendar',
    ],
    mockup: {
      channel: 'Capstone Team · Direct Chat & Board',
      members: 'Real-time Socket.io',
      postAuthor: 'Neha Verma',
      postBadge: 'Online now',
      postTime: 'Just now',
      postBody:
        'Just pushed the ER diagram and updated our project progress to 80%. Can you review the API schema before tomorrow’s milestone?',
      attachment: 'Capstone_ER_Schema_v3.png · Attached in chat',
      replies: [
        { author: 'Project Board', text: 'Smart Campus Scheduler · In Progress (80%)' },
        { author: 'Calendar', text: 'Milestone review scheduled · Tomorrow 4:00 PM' },
      ],
    },
  },
]
