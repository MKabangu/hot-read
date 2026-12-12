import Layout from '../layout/layout';
import Fab from './Fab';
import Tools from './Tools';
import SessionUsers from './SessionUsers';
import CompareNormal from './MedGemma/CompareNormal';
import AtlasOverlayMenu from './MedGemma/AtlasOverlayMenu';
import OnboardingOverlay from './OnboardingOverlay';
import { ViewerTeachingNotice } from './TeachingNotice';
import { HotSeatProvider } from '../context/HotSeatContext.jsx';
import HotSeatTopBar from './HotSeat/HotSeatTopBar.jsx';
import HotSeatBottomBar from './HotSeat/HotSeatBottomBar.jsx';
import RoomQrModal from './HotSeat/RoomQrModal.jsx';
import HotSeatQuestionsModal from './HotSeat/HotSeatQuestionsModal.jsx';
import { Toaster } from 'sonner';
import { useLocation } from "react-router-dom";

function MainPage() {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const isPreview = searchParams.get("preview") === "true";

  if (isPreview) {
    return <Layout />;
  }

  return (
    <HotSeatProvider>
      <Layout />
      <Tools />
      <HotSeatTopBar />
      <HotSeatBottomBar />
      <Fab />
      <SessionUsers />
      <ViewerTeachingNotice />
      <RoomQrModal />
      <HotSeatQuestionsModal />
      <CompareNormal />
      <AtlasOverlayMenu />
      <OnboardingOverlay page="viewer" />
      <Toaster position="top-right" />
    </HotSeatProvider>
  );
}

export default MainPage;
