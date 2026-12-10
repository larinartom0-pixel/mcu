import React from 'react';
import { Download, Terminal, Cpu, Layers, Cloud } from 'lucide-react';

interface GithubGuideProps {
  onDownloadZip: () => void;
  isExporting: boolean;
}

export const GithubGuide: React.FC<GithubGuideProps> = ({ onDownloadZip, isExporting }) => {
  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-6">
      <div className="rounded-lg border border-[#242c34] bg-[#14181c] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#e6edf3]">
            Збірка мода на ПК або автоматично в GitHub
          </h2>
          <p className="text-sm text-[#8b949e] mt-1">
            Можеш збирати локально через <span className="font-mono text-[#c9d1d9]">build_mod.bat</span> або просто запушити цей репозиторій на GitHub — хмара сама збере готовий <span className="font-mono text-[#c9d1d9]">.jar</span>.
          </p>
        </div>
        <button
          type="button"
          onClick={onDownloadZip}
          disabled={isExporting}
          className="inline-flex items-center gap-2 rounded-md bg-[#d97706] hover:bg-[#e58412] disabled:opacity-60 px-4 py-2 text-xs font-semibold text-[#0e1113] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>{isExporting ? 'Пакування архіву...' : 'Завантажити .zip проєкту'}</span>
        </button>
      </div>

      <div className="rounded-lg border border-[#2d3741] bg-[#121920] p-5 flex flex-col gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#e6edf3]">
          <Cloud className="w-4 h-4 text-[#d97706]" />
          <span>Автозбірка в цьому ж репозиторії GitHub (без Java і Gradle на ПК)</span>
        </div>
        <p className="text-xs text-[#9aa5b1] leading-relaxed">
          У репозиторій уже вбудовано <span className="font-mono text-[#c9d1d9]">.github/workflows/build-mod.yml</span> і скрипт <span className="font-mono text-[#c9d1d9]">scripts/export-mod.ts</span>. Після кожного оновлення гілки <span className="font-mono text-[#c9d1d9]">main</span> / <span className="font-mono text-[#c9d1d9]">master</span> GitHub Actions автоматично генерує код, збирає <span className="font-mono text-[#c9d1d9]">mine_cu-1.0.N.jar</span> під новою версією та публікує окремий реліз у <strong>Releases</strong>. Клієнт у грі сам перевіряє нові релізи, скачує оновлення і ставить його після перезапуску Minecraft. Свої структури <span className="font-mono text-[#c9d1d9]">.nbt</span> можна просто класти в <span className="font-mono text-[#c9d1d9]">custom_assets/</span> — вони підхопляться автоматично.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-lg border border-[#242c34] bg-[#14181c] p-5 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#e6edf3]">
            <Cpu className="w-4 h-4 text-[#d97706]" />
            <span>01. Встанови Java 21 (для ПК)</span>
          </div>
          <p className="text-xs text-[#9aa5b1] leading-relaxed">
            Для локальної збірки під Minecraft 1.21.1 потрібна саме <strong>Java 21 (JDK 21)</strong> (Temurin JDK 21 з <span className="font-mono text-[#c9d1d9]">adoptium.net</span>). Для хмарної збірки в GitHub ставити нічого не потрібно.
          </p>
        </div>

        <div className="rounded-lg border border-[#242c34] bg-[#14181c] p-5 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#e6edf3]">
            <Terminal className="w-4 h-4 text-[#d97706]" />
            <span>02. Запусти build_mod.bat</span>
          </div>
          <p className="text-xs text-[#9aa5b1] leading-relaxed">
            Розпакуй `.zip` у будь-яку папку та двічі клікни по <span className="font-mono text-[#c9d1d9]">build_mod.bat</span>. Скрипт сам скачає портативний Gradle 8.10.2 (при першому запуску), збере мод і покладе готовий `.jar` у папку <span className="font-mono text-[#c9d1d9]">output/</span>.
          </p>
        </div>

        <div className="rounded-lg border border-[#242c34] bg-[#14181c] p-5 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#e6edf3]">
            <Layers className="w-4 h-4 text-[#d97706]" />
            <span>03. Твоя структура Шару 0 (.nbt)</span>
          </div>
          <p className="text-xs text-[#9aa5b1] leading-relaxed">
            Збережи свою структуру через Structure Block і поклади її в <span className="font-mono text-[#c9d1d9]">custom_assets/layer_zero_lab.nbt</span> (для GitHub) або в <span className="font-mono text-[#c9d1d9]">src/main/resources/data/mine_cu/structure/layer_zero_lab.nbt</span>.
          </p>
          <pre className="mt-1 rounded bg-[#0c0f12] border border-[#222a32] px-2.5 py-2 text-[11px] font-mono text-[#e6edf3] overflow-x-auto">
            /minecu lab
          </pre>
        </div>
      </div>

      <div className="rounded-lg border border-[#242c34] bg-[#14181c] p-5">
        <h3 className="text-sm font-semibold text-[#e6edf3]">
          Як ми працюємо далі з оновленнями
        </h3>
        <p className="text-xs text-[#9aa5b1] leading-relaxed mt-2">
          Якщо при збірці у GitHub Actions або <span className="font-mono text-[#c9d1d9]">build_mod.bat</span> вилізе помилка — просто скопіюй текст помилки сюди, і я виправлю. Після оновлення репозиторію на GitHub кожен реліз отримує нову версію <span className="font-mono text-[#c9d1d9]">v1.0.N</span>, а встановлений у модах клієнт автоматично підтягує її при запуску.
        </p>
      </div>
    </div>
  );
};
