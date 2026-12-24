import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';

export default function Pagination({ page, pages, total, onChange }) {
  if (!pages || pages <= 1) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-400">
      <span>
        Page {page} of {pages}
        {total ? ` · ${total} total` : ''}
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="btn-secondary !px-4 !py-2"
        >
          <FiChevronLeft /> Prev
        </button>
        <button
          type="button"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
          className="btn-secondary !px-4 !py-2"
        >
          Next <FiChevronRight />
        </button>
      </div>
    </div>
  );
}
