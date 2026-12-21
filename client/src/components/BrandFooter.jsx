import { FiGithub } from 'react-icons/fi';

export default function BrandFooter({ compact = false }) {
  return (
    <footer className="app-footer mt-auto px-5 py-5 sm:px-8">
      <div className={`mx-auto flex max-w-7xl flex-col ${compact ? 'items-center text-center' : 'items-start sm:flex-row sm:items-center sm:justify-between'} gap-2 text-xs`}>
        <p>© {new Date().getFullYear()} ShopLedger Pro. All rights reserved.</p>
        <p>Designed &amp; developed by <span className="font-semibold text-neutral-300">Bishal Kumar Yadav</span></p>
        <a href="https://github.com/bishalyadav854" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2" aria-label="Developer GitHub profile"><FiGithub className="h-4 w-4" /> Developer GitHub</a>
        <p className="text-neutral-600">Made for independent businesses in Nepal</p>
      </div>
    </footer>
  );
}
