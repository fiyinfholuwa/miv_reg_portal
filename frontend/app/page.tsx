import HubLanding from '../components/landing/HubLanding';

// Runs before first paint so returning visitors and /#section links never see the
// intro flash. The key matches SEEN_KEY in components/landing/HubIntro.tsx.
const skipIntro = "try{if(location.hash||sessionStorage.getItem('miv-intro-seen')==='1')document.documentElement.dataset.mivIntro='skip'}catch(e){}";

export default function Page() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: skipIntro }} />
      <HubLanding />
    </>
  );
}
