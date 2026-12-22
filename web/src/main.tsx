import { StrictMode, Suspense, lazy, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { Classroom } from './pages/Classroom.tsx';
import { Home } from './pages/Home.tsx';
import { Ideas } from './pages/Ideas.tsx';
import { Quiz } from './pages/Quiz.tsx';
import { Student } from './pages/Student.tsx';
import { Foot } from './ui/Foot.tsx';
import { Link } from './ui/Link.tsx';
import { Logo } from './ui/Marks.tsx';
import { Oops } from './ui/Oops.tsx';
import { usePath } from './ui/route.ts';
import './styles.css';

/** Loaded when it's asked for, because it brings all the results with it. */
const Evidence = lazy(() => import('./pages/Evidence.tsx').then((m) => ({ default: m.Evidence })));

const PAGES: Record<string, { title: string; page: React.ComponentType }> = {
  '/': { title: 'The Benny Test: what can your quiz not see?', page: Home },
  '/class': { title: 'Read a whole class | The Benny Test', page: Classroom },
  '/evidence': { title: 'Does it work? | The Benny Test', page: Evidence },
  '/ideas': { title: '74 wrong ideas that make sense | The Benny Test', page: Ideas },
  '/student': { title: 'Read a student’s answers | The Benny Test', page: Student },
  '/quiz': { title: 'Check a quiz | The Benny Test', page: Quiz },
};

function App() {
  const path = usePath();
  const { title, page: Page } = PAGES[path] ?? PAGES['/']!;
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    document.title = title;
    if (first.current) first.current = false;
    else main.current?.focus({ preventScroll: true });
  }, [title]);
  return (
    <>
      <a className="skip" href="#main">Skip to the page</a>
      <header className="top wrap">
        <Link to="/" className="brand"><Logo />The Benny Test</Link>
        <nav aria-label="Main">
          <Link to="/quiz">Check a quiz</Link>
          <Link to="/student">Read a student</Link>
          <Link to="/class">Read a class</Link>
          <Link to="/ideas">The wrong ideas</Link>
          <Link to="/evidence">Evidence</Link>
        </nav>
      </header>
      <main id="main" ref={main} tabIndex={-1}>
        <Oops key={path}>
          <Suspense fallback={<p className="wrap page lede soft">Loading…</p>}><Page /></Suspense>
        </Oops>
      </main>
      <Foot />
    </>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
