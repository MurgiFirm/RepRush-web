'use client';
/** A dead or mistyped address (screen `notfound`). */
import MessagePage from '@/components/layout/message-page';
import { Button } from '@/components/kit/controls';

export default function NotFound() {
  return (
    <MessagePage
      pose="face-shock"
      height={270}
      title="Wrong gym."
      body="This page doesn’t exist, or the link has expired."
    >
      <Button href="/home">Take me home</Button>
    </MessagePage>
  );
}
