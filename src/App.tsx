import { useEffect } from 'react';
import './App.css';
import MainPage from './components/MainPage'
import { DataProvider } from './context/DataContext';
import { UserProvider } from './context/UserContext';
import HomePage from "./components/Home/HomePage"
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import UpdatePassword from './login/UpdatePassword';

const AudienceRoute = () => {
  const { search } = useLocation();
  return search ?
    <UserProvider>
      <DataProvider>
        <MainPage />
      </DataProvider>
    </UserProvider> :
    <UserProvider>
      <HomePage />
      <Toaster position="top-right" />
    </UserProvider>;
};

function App() {
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  const basename = import.meta.env.BASE_URL

  return (
    <div className="App overflow-y-scroll no-scrollbar">
      <Helmet>
        <meta property="title" content="HotRead — Morning Hot Seat Rounds" />
        <meta property="description" content="Interactive radiology resident morning hot seat conference viewer" />
      </Helmet>
      <Router basename={basename}>
        <Routes>
          <Route path="/" element={<AudienceRoute />} />
          <Route path="/passwordreset" element={<UpdatePassword />} />
          <Route path="*" element={<AudienceRoute />} />
        </Routes>
      </Router>
    </div>
  );
}

export default App;
