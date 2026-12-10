import React, { useMemo, useState } from 'react';
import { Check, Copy, FileCode2, FolderTree, Search } from 'lucide-react';
import { ModFile } from '../mod/projectGenerator';

interface ProjectFilesExplorerProps {
  files: ModFile[];
}

const CATEGORY_LABELS: Record<'all' | ModFile['category'], string> = {
  all: 'Усі файли',
  java: 'Java-код',
  assets: 'Моделі та ресурси',
  worldgen: 'Перший шар і лут',
  build: 'Gradle та збірка',
};

export const ProjectFilesExplorer: React.FC<ProjectFilesExplorerProps> = ({ files }) => {
  const [category, setCategory] = useState<'all' | ModFile['category']>('all');
  const [query, setQuery] = useState('');
  const [selectedPath, setSelectedPath] = useState<string>(
    files.find((f) => f.path.endsWith('GeotreeBlock.java'))?.path ?? files[0]?.path ?? ''
  );
  const [copied, setCopied] = useState(false);

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return files.filter((f) => {
      if (category !== 'all' && f.category !== category) return false;
      if (q && !f.path.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [files, category, query]);

  const activeFile =
    files.find((f) => f.path === selectedPath) ?? filteredFiles[0] ?? files[0];

  const handleCopy = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Filter & search toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:w-auto flex items-center gap-1 p-1 rounded-lg bg-[#14181c] border border-[#242c34] overflow-x-auto no-scrollbar">
          {(Object.keys(CATEGORY_LABELS) as Array<'all' | ModFile['category']>).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-[#232b34] text-white'
                  : 'text-[#8b949e] hover:text-white'
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#7d8792] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Пошук файлу..."
            className="w-full rounded-md border border-[#242c34] bg-[#14181c] pl-8 pr-3 py-1.5 text-xs text-[#e6edf3] placeholder:text-[#6e7681] focus:outline-none focus:border-[#d97706]"
          />
        </div>
      </div>

      {/* File Tree + Code Reader */}
      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4 min-h-[540px]">
        <aside className="rounded-lg border border-[#242c34] bg-[#14181c] p-2 max-h-[240px] lg:max-h-[600px] overflow-y-auto">
          <div className="flex items-center justify-between px-2 py-1.5 text-xs text-[#8b949e]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <FolderTree className="w-3.5 h-3.5" />
              Структура проєкту
            </span>
            <span className="font-mono tabular-nums">{filteredFiles.length}</span>
          </div>
          {filteredFiles.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-[#7d8792]">
              Файлів за цим запитом не знайдено.
            </div>
          ) : (
            <div className="flex flex-col gap-0.5 mt-1">
              {filteredFiles.map((file) => {
                const isSelected = activeFile?.path === file.path;
                const fileName = file.path.split('/').pop() || file.path;
                const dirPath = file.path.slice(0, Math.max(0, file.path.length - fileName.length - 1));
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`w-full px-2.5 py-2 rounded-md text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#212830] text-white'
                        : 'text-[#aeb7c0] hover:bg-[#1a2026] hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileCode2 className="w-3.5 h-3.5 text-[#d97706] shrink-0" />
                      <span className="text-xs font-mono truncate">{fileName}</span>
                    </div>
                    {dirPath && (
                      <div className="pl-5 text-[11px] font-mono text-[#6e7681] truncate">
                        {dirPath}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        <section className="rounded-lg border border-[#242c34] bg-[#101417] flex flex-col overflow-hidden max-h-[600px]">
          {activeFile && (
            <>
              <div className="flex items-center justify-between gap-4 px-4 py-2.5 border-b border-[#222a32] bg-[#14181c]">
                <span className="text-xs font-mono text-[#c9d1d9] truncate">
                  {activeFile.path}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#2c353f] bg-[#191f25] px-2.5 py-1 text-xs font-medium text-[#c9d1d9] hover:text-white hover:bg-[#222a32] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#5da79c]" />
                      <span>Скопійовано</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Копіювати</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 text-xs leading-relaxed font-mono text-[#d0d7de] overflow-auto flex-1 tabular-nums">
                <code>{activeFile.content}</code>
              </pre>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
