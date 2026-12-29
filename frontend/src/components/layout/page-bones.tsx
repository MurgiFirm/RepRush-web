'use client';
/** The shape of a tab page while it is on its way (screen `loading`). */
import { useEffect, useState } from 'react';
import { Bone } from '@/components/kit/shell';

export default function PageBones() {
  // Nothing for the first moment: a fast load must not flash grey blocks.
  const [show, setShow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShow(true), 150);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="kit min-h-[100dvh]" aria-busy="true">
      <span className="sr-only">Loading</span>
      {show && (
        <div className="mx-auto flex max-w-[480px] flex-col gap-4 px-5 pt-4">
          <div className="flex justify-between">
            <Bone h={40} w={130} />
            <Bone h={40} w={110} />
          </div>
          <div className="ks-bone k-loop h-[230px] rounded-hero bg-raise" aria-hidden />
          <Bone h={76} />
          <Bone h={250} />
          <Bone h={60} />
        </div>
      )}
    </div>
  );
}
