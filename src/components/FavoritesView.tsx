import { ArrowDown, ArrowUp, Maximize2, Star } from 'lucide-react';
import { useOctoCamStore } from '../store/useOctoCamStore';

export function FavoritesView() {
  const {
    cameras,
    cameraOrder,
    favorites,
    activeServerId,
    session,
    toggleFavorite,
    updateFavoriteGroup,
    moveCameraOrder,
    openCamera,
  } = useOctoCamStore();

  const userFavs = favorites.filter(
    (f) => f.serverId === activeServerId && f.username === session?.username
  );
  const rank = new Map(cameraOrder.map((id, idx) => [id, idx]));
  const sortedCameras = [...cameras].sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999));

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Favoritos, grupos e ordem local
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Preferências isoladas por servidor e usuário, persistidas localmente no dispositivo.
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] divide-y divide-slate-200 dark:divide-slate-800/70">
        {sortedCameras.map((camera, idx) => {
          const fav = userFavs.find((f) => f.cameraId === camera.id);
          return (
            <div
              key={camera.id}
              className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => toggleFavorite(camera.id)}
                  className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-md cursor-pointer transition-colors ${
                    fav
                      ? 'text-amber-500 hover:bg-amber-500/10'
                      : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2D45]'
                  }`}
                  aria-label={fav ? `Remover ${camera.displayName} dos favoritos` : `Adicionar ${camera.displayName} aos favoritos`}
                >
                  <Star className={`w-4 h-4 ${fav ? 'fill-current' : ''}`} />
                </button>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                    {camera.displayName}
                  </p>
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {camera.width}×{camera.height} · {camera.codec.toUpperCase()} · {camera.group ?? 'Sem grupo'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {fav && (
                  <select
                    aria-label={`Grupo de ${camera.displayName}`}
                    value={fav.group}
                    onChange={(e) => updateFavoriteGroup(camera.id, e.target.value)}
                    className="min-h-[38px] rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] px-2.5 text-xs text-slate-800 dark:text-slate-100"
                  >
                    <option value="Acesso">Acesso</option>
                    <option value="Garagem">Garagem</option>
                    <option value="Externas">Externas</option>
                    <option value="Internas">Internas</option>
                    <option value="Favoritas">Favoritas</option>
                  </select>
                )}

                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveCameraOrder(camera.id, 'up')}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
                  aria-label={`Mover ${camera.displayName} para cima`}
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={idx === sortedCameras.length - 1}
                  onClick={() => moveCameraOrder(camera.id, 'down')}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
                  aria-label={`Mover ${camera.displayName} para baixo`}
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openCamera(camera.id)}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-md text-slate-500 hover:text-[#2563EB] dark:hover:text-[#60A5FA] cursor-pointer"
                  aria-label={`Abrir ${camera.displayName}`}
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
