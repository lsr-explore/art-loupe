import { getSession } from '@artloupe/auth/server';

import { DrawingDice } from '@/components/drawing-dice/drawing-dice';

const DrawingDicePage = async () => {
  const session = await getSession();
  return session ? <DrawingDice username={session.username} /> : null;
};

export default DrawingDicePage;
