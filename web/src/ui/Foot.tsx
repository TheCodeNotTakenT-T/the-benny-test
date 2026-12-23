import { Link } from './Link.tsx';

export const REPO = 'https://github.com/TheCodeNotTakenT-T/benny-test';
export const VIDEO = 'https://youtu.be/EAVi3fZeYyU';

export function Foot() {
  return (
    <footer className="foot">
      <div className="wrap">
        <div>
          <h2>What it can’t do</h2>
          <p>It reads number questions, not word problems. It has never been used in a classroom. It can be wrong about a student, so ask them before you act on it. <Link to="/evidence#open">More about its limits</Link></p>
        </div>
        <div>
          <h2>Your students’ work stays with you</h2>
          <p>Everything happens in this browser tab. There is no account and no server, and nothing you paste is sent anywhere.</p>
        </div>
        <div>
          <h2>Where it comes from</h2>
          <p>
            Turning student errors into rules a computer can run goes back to <a href="https://doi.org/10.1207/s15516709cog0202_4">Brown and Burton’s BUGGY (1978)</a>. The name is Benny’s, from <a href="https://gwern.net/doc/math/1973-erlwanger.pdf">Erlwanger (1973)</a>. <a href={REPO}>Read the code</a>
          </p>
        </div>
      </div>
    </footer>
  );
}
