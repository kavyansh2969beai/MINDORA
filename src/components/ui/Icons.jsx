export function Icon({
  name,
  size = 18,
  strokeWidth = 1.75,
  className = '',
  ...props
}) {
  const base = {
    viewBox: '0 0 24 24',
    width: size,
    height: size,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    className: `mindora-icon ${className}`.trim(),
    'aria-hidden': true,
    ...props,
  }

  switch (name) {
    case 'home':
      return (
        <svg {...base}>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
        </svg>
      )
    case 'calendar':
      return (
        <svg {...base}>
          <rect x="3" y="4.5" width="18" height="16.5" rx="2.5" />
          <path d="M8 2.5v4M16 2.5v4M3 9.5h18" />
        </svg>
      )
    case 'notes':
      return (
        <svg {...base}>
          <path d="M14.5 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7.5L14.5 3Z" />
          <path d="M14 3v5h5M8.5 13h7M8.5 17h4.5" />
        </svg>
      )
    case 'resources':
      return (
        <svg {...base}>
          <path d="M4 19.5V6a2 2 0 0 1 2-2h4.2l1.8 2.2H18a2 2 0 0 1 2 2v11.3a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19.5Z" />
        </svg>
      )
    case 'projects':
      return (
        <svg {...base}>
          <rect x="3" y="3.5" width="7.5" height="7.5" rx="1.8" />
          <rect x="13.5" y="3.5" width="7.5" height="7.5" rx="1.8" />
          <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.8" />
          <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.8" />
        </svg>
      )
    case 'chats':
      return (
        <svg {...base}>
          <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z" />
        </svg>
      )
    case 'communities':
      return (
        <svg {...base}>
          <circle cx="9" cy="8" r="3.2" />
          <path d="M3 19.5a6 6 0 0 1 12 0" />
          <circle cx="16.5" cy="9.2" r="2.4" />
          <path d="M15.5 19.5a4.8 4.8 0 0 1 5.5-3.8" />
        </svg>
      )
    case 'assistant':
    case 'sparkles':
      return (
        <svg {...base}>
          <path d="m12 3 1.7 4.6L18.3 9.3l-4.6 1.7L12 15.6l-1.7-4.6-4.6-1.7 4.6-1.7L12 3Z" />
          <path d="M19 14.5 19.8 16.7 22 17.5l-2.2.8L19 20.5l-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
        </svg>
      )
    case 'profile':
    case 'user':
      return (
        <svg {...base}>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
        </svg>
      )
    case 'search':
      return (
        <svg {...base}>
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </svg>
      )
    case 'plus':
      return (
        <svg {...base}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      )
    case 'check':
      return (
        <svg {...base}>
          <path d="m5 12.5 4.5 4.5L19 7" />
        </svg>
      )
    case 'close':
      return (
        <svg {...base}>
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      )
    case 'trash':
      return (
        <svg {...base}>
          <path d="M3.5 6h17" />
          <path d="M8.5 6V4a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v2" />
          <path d="m18.5 6-.8 13a2 2 0 0 1-2 1.8H8.3a2 2 0 0 1-2-1.8L5.5 6" />
          <path d="M10 11v5M14 11v5" />
        </svg>
      )
    case 'edit':
      return (
        <svg {...base}>
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      )
    case 'sun':
      return (
        <svg {...base}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      )
    case 'moon':
      return (
        <svg {...base}>
          <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />
        </svg>
      )
    case 'logout':
      return (
        <svg {...base}>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="M16 17l5-5-5-5" />
          <path d="M21 12H9" />
        </svg>
      )
    case 'menu':
      return (
        <svg {...base}>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      )
    case 'arrow-right':
      return (
        <svg {...base}>
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      )
    case 'arrow-left':
      return (
        <svg {...base}>
          <path d="M19 12H5M11 6l-6 6 6 6" />
        </svg>
      )
    case 'arrow-up-right':
      return (
        <svg {...base}>
          <path d="M7 17 17 7M8 7h9v9" />
        </svg>
      )
    case 'chevron-left':
      return (
        <svg {...base}>
          <path d="m15 18-6-6 6-6" />
        </svg>
      )
    case 'chevron-right':
      return (
        <svg {...base}>
          <path d="m9 18 6-6-6-6" />
        </svg>
      )
    case 'chevron-down':
      return (
        <svg {...base}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      )
    case 'paperclip':
      return (
        <svg {...base}>
          <path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5" />
        </svg>
      )
    case 'send':
      return (
        <svg {...base}>
          <path d="M22 2 11 13" />
          <path d="M22 2 15 22l-4-9-9-4Z" />
        </svg>
      )
    case 'download':
      return (
        <svg {...base}>
          <path d="M12 3v12M7 10l5 5 5-5" />
          <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        </svg>
      )
    case 'upload':
      return (
        <svg {...base}>
          <path d="M12 15V3M7 8l5-5 5 5" />
          <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        </svg>
      )
    case 'trophy':
      return (
        <svg {...base}>
          <path d="M6 4h12v5a6 6 0 0 1-12 0V4Z" />
          <path d="M6 6H3.5a1.5 1.5 0 0 0 0 3H6M18 6h2.5a1.5 1.5 0 0 1 0 3H18" />
          <path d="M12 15v4M8 21h8" />
        </svg>
      )
    case 'heart':
      return (
        <svg {...base}>
          <path d="M19.5 13.5 12 20.5l-7.5-7a4.8 4.8 0 0 1 6.8-6.8l.7.7.7-.7a4.8 4.8 0 0 1 6.8 6.8Z" />
        </svg>
      )
    case 'heart-filled':
      return (
        <svg {...base} fill="currentColor">
          <path d="M19.5 13.5 12 20.5l-7.5-7a4.8 4.8 0 0 1 6.8-6.8l.7.7.7-.7a4.8 4.8 0 0 1 6.8 6.8Z" />
        </svg>
      )
    case 'settings':
      return (
        <svg {...base}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 0 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 0 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 0 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 0 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
        </svg>
      )
    case 'more':
      return (
        <svg {...base}>
          <circle cx="12" cy="5.5" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="12" cy="18.5" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'file':
      return (
        <svg {...base}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
          <path d="M14 2v6h6M8 13h8M8 17h5" />
        </svg>
      )
    case 'image':
      return (
        <svg {...base}>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="8.5" cy="9.5" r="1.5" />
          <path d="m21 15-4.5-4.5L7 20" />
        </svg>
      )
    case 'clock':
      return (
        <svg {...base}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      )
    case 'alert':
      return (
        <svg {...base}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v4.5M12 16h.01" />
        </svg>
      )
    case 'folder':
      return (
        <svg {...base}>
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
        </svg>
      )
    case 'layers':
      return (
        <svg {...base}>
          <path d="m12 3 9 4.5-9 4.5-9-4.5L12 3Z" />
          <path d="m3 12 9 4.5 9-4.5" />
          <path d="m3 16.5 9 4.5 9-4.5" />
        </svg>
      )
    case 'eye':
      return (
        <svg {...base}>
          <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z" />
          <circle cx="12" cy="12" r="2.8" />
        </svg>
      )
    case 'eye-off':
      return (
        <svg {...base}>
          <path d="M17.9 17.9A10.6 10.6 0 0 1 12 18.5C5.8 18.5 2 12 2 12a18 18 0 0 1 4.1-4.9" />
          <path d="M9.9 5.7A9.4 9.4 0 0 1 12 5.5c6.2 0 10 6.5 10 6.5a18 18 0 0 1-2.5 3.4" />
          <path d="m2 2 20 20" />
        </svg>
      )
    case 'copy':
      return (
        <svg {...base}>
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      )
    case 'align-left':
      return (
        <svg {...base}>
          <path d="M4 6h16M4 12h10M4 18h14" />
        </svg>
      )
    case 'align-center':
      return (
        <svg {...base}>
          <path d="M4 6h16M7 12h10M5 18h14" />
        </svg>
      )
    case 'align-right':
      return (
        <svg {...base}>
          <path d="M4 6h16M10 12h10M6 18h14" />
        </svg>
      )
    case 'align-justify':
      return (
        <svg {...base}>
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      )
    case 'list':
      return (
        <svg {...base}>
          <path d="M9 6h11M9 12h11M9 18h11" />
          <circle cx="4.5" cy="6" r="1" fill="currentColor" stroke="none" />
          <circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none" />
          <circle cx="4.5" cy="18" r="1" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'list-ordered':
      return (
        <svg {...base}>
          <path d="M10 6h10M10 12h10M10 18h10" />
          <path d="M4 6h1.5v4M4 10h2M4 15.5a1 1 0 0 1 2 0c0 1-2 1.5-2 2.5h2" />
        </svg>
      )
    case 'globe':
      return (
        <svg {...base}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18" />
          <path d="M12 3a13.5 13.5 0 0 1 3.5 9 13.5 13.5 0 0 1-3.5 9 13.5 13.5 0 0 1-3.5-9A13.5 13.5 0 0 1 12 3Z" />
        </svg>
      )
    case 'target':
      return (
        <svg {...base}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'rocket':
      return (
        <svg {...base}>
          <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09Z" />
          <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2Z" />
          <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
        </svg>
      )
    case 'award':
      return (
        <svg {...base}>
          <circle cx="12" cy="8.5" r="5.5" />
          <path d="M8.5 13.2 7 21l5-2.5L17 21l-1.5-7.8" />
        </svg>
      )
    case 'tasks':
    case 'check-square':
      return (
        <svg {...base}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
          <path d="m8.5 12 2.4 2.4L16 9.2" />
        </svg>
      )
    case 'compass':
      return (
        <svg {...base}>
          <circle cx="12" cy="12" r="9" />
          <path d="m15.5 8.5-2.2 5.2-5.2 2.2 2.2-5.2 5.2-2.2Z" />
        </svg>
      )
    case 'book':
      return (
        <svg {...base}>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 22V5.5Z" />
          <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5A2.5 2.5 0 0 1 20 22V5.5Z" />
        </svg>
      )
    default:
      return (
        <svg {...base}>
          <circle cx="12" cy="12" r="4" />
        </svg>
      )
  }
}

export default Icon
