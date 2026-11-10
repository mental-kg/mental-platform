import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
export default function DebugTools() {
  if (new URLSearchParams(window.location.search).get('debug') !== '1')
    return null;
  return <ReactQueryDevtools initialIsOpen={false} />;
}
