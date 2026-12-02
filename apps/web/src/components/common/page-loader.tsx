import { LogoLoader } from './logo-loader';

/**
 * Повноекранний лоадер з пульсуючим логотипом точно посередині екрана.
 * Для переходів між маршрутами й `loading.tsx`; з'являється через 150ms (див. `.page-loader`).
 */
export function PageLoader() {
  return (
    <div className="page-loader bg-background/70 fixed inset-0 z-100 flex items-center justify-center backdrop-blur-sm">
      <LogoLoader size="lg" />
    </div>
  );
}
