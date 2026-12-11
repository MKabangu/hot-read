import { createContext, useState,useReducer,useEffect } from 'react';
import LoadingPage from '../components/LoadingPage.jsx';
import { cl } from './SupabaseClient.jsx';
import { generateRandomName } from '../lib/constants.js';
import { loadUserProfile, saveUserProfile } from '../lib/hotSeatPresets.js';
import { toast } from "sonner";


// Create the context
export const UserContext = createContext({});    
export const UserDispatchContext = createContext({});

function getOrCreateFallbackGuestId() {
  try {
    const key = 'hotread_guest_id_v1';
    let id = localStorage.getItem(key);
    if (!id) {
      id = (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? `guest-${crypto.randomUUID()}`
        : `guest-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return `guest-${Date.now()}`;
  }
}

function decorateUserWithProfile(user) {
  if (!user) return null;
  const savedProfile = loadUserProfile();
  const baseName = savedProfile?.name || user.user_metadata?.full_name || user.user_metadata?.name;
  const pgy = savedProfile?.pgy || '';
  if (user.is_anonymous) {
    const fallbackName = baseName || generateRandomName();
    return {
      ...user,
      email: fallbackName,
      displayName: fallbackName,
      pgy,
      user_metadata: {
        ...user.user_metadata,
        full_name: fallbackName,
        pgy,
      },
    };
  }
  const resolvedName = baseName || user.email || 'Attending';
  return {
    ...user,
    displayName: resolvedName,
    pgy,
    user_metadata: {
      ...user.user_metadata,
      full_name: resolvedName,
      pgy,
    },
  };
}

// Create a provider component
export const UserProvider = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [data, userDispatch] = useReducer(dataReducer, {});


  useEffect(() => {
   
    const setupSupabase = async () => {
        let user = null;
        try {
          // if there is a user logged in, store that as user
          const res = await cl.auth.getUser();
          user = res?.data?.user || null;
          if (!user) {
              // otherwise, use anonymous login
              const anonRes = await cl.auth.signInAnonymously();
              user = anonRes?.data?.user || null;
          }
        } catch (err) {
          console.warn('Supabase auth fallback to local guest:', err);
        }

        if (!user) {
          user = {
            id: getOrCreateFallbackGuestId(),
            is_anonymous: true,
            email: '',
            user_metadata: {},
          };
        }

        const decoratedUser = decorateUserWithProfile(user);
        if (decoratedUser?.is_anonymous) {
          const label = decoratedUser.pgy
            ? `${decoratedUser.displayName} (${decoratedUser.pgy})`
            : decoratedUser.displayName;
          toast(`Joined as ${label}`);
        }

        const ss = cl.auth.onAuthStateChange(
            (event, session) => {
                    if (event === 'SIGNED_IN' && session?.user) {
                        userDispatch({type: 'auth_update', payload: {session}})
                  } else if (event === 'SIGNED_OUT') {
                    userDispatch({type: 'log_out', payload: {session}})
                  }
            }
        )

        userDispatch({type: 'supabase_initialized', payload: {supabaseClient: cl, supabaseAuthSubscription: ss, userData: decoratedUser}})
        setLoading(false);
    }
    setupSupabase()
    return () => {
        userDispatch({ type: 'clean_up_supabase' })    
    }

}, []);


if (loading) return <LoadingPage />;

  return (
    <UserContext.Provider value={{ data }}>
        <UserDispatchContext.Provider value={{ userDispatch }}>
      {children}
     </UserDispatchContext.Provider>
    </UserContext.Provider>
  );
};

export function dataReducer(data, action) {
   
    let new_data = {...data};
   
    switch (action.type) {

        case 'supabase_initialized':
            new_data = { ...data, ...action.payload };
            break;
        case 'clean_up_supabase':
            new_data = {...data}
            data?.supabaseAuthSubscription?.data?.subscription?.unsubscribe();
            data?.supabaseClient?.removeAllChannels();
            break;
        case 'auth_update':
            new_data = {
              ...data,
              userData: decorateUserWithProfile(action.payload?.session?.user) || data.userData,
            };
            break;
        case 'update_profile': {
            const { name, pgy } = action.payload || {};
            saveUserProfile({ name: name || '', pgy: pgy || '' });
            if (data.userData) {
              const displayName = (name && name.trim()) || data.userData.displayName || data.userData.email;
              new_data = {
                ...data,
                userData: {
                  ...data.userData,
                  email: data.userData.is_anonymous ? displayName : data.userData.email,
                  displayName,
                  pgy: pgy || '',
                  user_metadata: {
                    ...data.userData.user_metadata,
                    full_name: displayName,
                    pgy: pgy || '',
                  },
                },
              };
            }
            break;
        }
        case 'log_out':
            new_data = { ...data, userData: null };
            break;
    }
    return new_data;
}
