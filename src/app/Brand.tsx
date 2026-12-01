export function BrandMark({ size = 38 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 48 48" fill="none">
      <rect width="48" height="48" rx="12" fill="#BCE8AE" />
      <path d="M24 9.5 13.5 24.1h6.1l-7.4 9.5h10.1v5.5h3.4v-5.5h10.1l-7.4-9.5h6.1L24 9.5Z" fill="#163D2E"/>
      <path d="M24 17.4 20 23.2h4.1l-4.4 6h8.7l-4.4-6h4.1L24 17.4Z" fill="#BCE8AE"/>
    </svg>
  )
}

export function Brand({ expanded = false }: { expanded?: boolean }) {
  return <span className="brand"><BrandMark /><span><strong>LTM</strong>{expanded && <small>Liberia Tree Management</small>}</span></span>
}
