import React from 'react';
import { CliffgateGame } from './components/CliffgateGame';

export default function App() {
  return (
    <main className="min-h-screen w-full bg-[#0a0a0e] text-[#d1d5db] flex flex-col items-center justify-center p-2 sm:p-4 selection:bg-amber-600 selection:text-white">
      <CliffgateGame />
    </main>
  );
}
