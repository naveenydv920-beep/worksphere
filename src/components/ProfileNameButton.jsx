import { ArrowUpRight } from 'lucide-react';

export default function ProfileNameButton({ name, onOpen }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={(e) => { e.stopPropagation(); onOpen(); }}
      className="group inline-flex cursor-pointer items-center gap-1 text-left hover:text-[#A5B4FC]"
    >
      <span>{name}</span>
      <ArrowUpRight size={14} aria-hidden="true" className="shrink-0 text-slate-500 group-hover:text-[#818CF8]" />
    </button>
  );
}