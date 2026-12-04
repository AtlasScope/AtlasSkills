// One drawn mark per problem family (library.json v3.families). 24px grid, stroked, inherits the family colour.
const PATHS: Record<string, React.ReactNode> = {
  broken: <><path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z" /></>,
  data: <><ellipse cx="12" cy="6" rx="7" ry="2.6" /><path d="M5 6v6c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6V6" /><path d="M5 12v6c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v-6" /></>,
  look: <><path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.4l-1.9-5.6-5.6-1.9L10.1 9 12 3.5Z" /><path d="M18.5 15.5 19.3 18l2.2.8-2.2.8-.8 2.4-.8-2.4-2.2-.8 2.2-.8.8-2.5Z" /></>,
  ship: <><path d="M12 3c3 1.8 4.6 5 4.6 8.6 0 1.9-.4 3.6-1.1 5.1H8.5c-.7-1.5-1.1-3.2-1.1-5.1C7.4 8 9 4.8 12 3Z" /><circle cx="12" cy="10" r="1.7" /><path d="M8.5 16.7 6 19.5l.4-4M15.5 16.7l2.5 2.8-.4-4M10.5 19.5h3" /></>,
  product: <><circle cx="12" cy="12" r="8.5" /><path d="m15.4 8.6-2.1 4.7-4.7 2.1 2.1-4.7 4.7-2.1Z" /></>,
  agent: <><path d="M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H11l-4 3.2v-3.2h-.5a2 2 0 0 1-2-2v-8Z" /><path d="M8.5 10.5h7M8.5 13h4" /></>,
};

export function FamilyIcon({ k, className = "fam-i" }: { k: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {PATHS[k]}
    </svg>
  );
}
