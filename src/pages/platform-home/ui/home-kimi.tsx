import { KimiCompanion } from '@/shared/ui/animated-kimi';

function claimHello() {
  try {
    const key = 'mental-kimi-home-hello';
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, '1');
    return true;
  } catch {
    return false;
  }
}

export function HomeKimi() {
  return (
    <KimiCompanion
      size={80}
      persistent
      trackPointer
      reaction={{ id: 'home-hello', state: 'hello' }}
      claimReaction={claimHello}
    />
  );
}
