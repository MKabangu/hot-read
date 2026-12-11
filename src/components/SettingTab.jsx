import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ChevronRight, LogOut, Home, UserCheck } from "lucide-react";
import { useContext, useState } from "react";
import { UserContext, UserDispatchContext } from "../context/UserContext"
import { PGY_LEVELS } from "../lib/hotSeatPresets.js"
import { useNavigate } from "react-router-dom";
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { toast } from "sonner";


import {
  Card,
  CardContent,
} from "@/components/ui/card"


function SettingTab() {
  const { userData, supabaseClient } = useContext(UserContext).data;
  const { userDispatch } = useContext(UserDispatchContext);
  const navigate = useNavigate();

  const [nameInput, setNameInput] = useState(userData?.displayName || "");
  const [pgyInput, setPgyInput] = useState(userData?.pgy || "");

  // Guard against null userData (e.g. during logout transition)
  if (!userData) return null;

  async function logOut() {

    try {
      let { error } = await supabaseClient.auth.signOut({ scope: 'global', })
      if (error) throw error;

      //log back in as Anonymous user 
      await supabaseClient.auth.signInAnonymously();
    } catch (error) {
      console.log(error)
    }
  }
  // Get initials from user name for avatar fallback
  const getInitials = (name, email) => {
    if (!name && !email) return "GU";
    const source = name || email;
    return source
      .split(" ")
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .substring(0, 2)
  }

  const isAnonymous = userData.is_anonymous;
  const displayName = userData.displayName || userData.user_metadata?.name || userData.email || "Guest User";
  const displayEmail = isAnonymous ? (userData.pgy ? `${userData.pgy} · Guest Session` : "Guest Session") : userData.email;

  const saveProfile = () => {
    userDispatch({ type: "update_profile", payload: { name: nameInput.trim(), pgy: pgyInput } });
    toast.success("Profile updated");
  };

  return (
    <Card className="border-0 bg-slate-950 text-slate-100">
      <CardContent>
        <div className="py-4 flex items-center space-x-4 border-b border-slate-800">
          <Avatar className="h-14 w-14">
            <AvatarFallback className={`text-base font-bold ${isAnonymous ? 'bg-blue-500/20 text-blue-300' : 'bg-slate-800 text-slate-200'}`}>
              {getInitials(displayName, userData.email)}
            </AvatarFallback>
          </Avatar>
          <div className="space-y-1">
            <h3 className="font-medium text-base">{displayName}</h3>
            <p className="text-xs text-slate-400">{displayEmail}</p>
          </div>
        </div>

        <div className="mt-4 space-y-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
            <UserCheck className="h-4 w-4 text-blue-400" />
            Rounds Display Profile
          </div>
          <Input
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Display name (e.g., Dr. Smith)"
            className="h-8 text-xs bg-slate-900 border-slate-800"
          />
          <div className="flex flex-wrap gap-1.5">
            {PGY_LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setPgyInput(pgyInput === lvl ? "" : lvl)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                  pgyInput === lvl
                    ? "bg-blue-600/20 border-blue-500 text-blue-300"
                    : "bg-slate-900 border-slate-800 text-slate-400"
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
          <Button size="sm" onClick={saveProfile} className="w-full h-8 text-xs">
            Save Profile
          </Button>
        </div>

        <div className="mt-4 space-y-2">
          <Button
            variant="ghost"
            className="w-full justify-start text-left h-auto py-3"
            onClick={() => { navigate("/"); }}
          >
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-3">
                <Home className="h-5 w-5" />
                <span>Navigate Home</span>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </div>
          </Button>
          {!isAnonymous && (
            <Button
              variant="ghost"
              className="w-full justify-start text-left h-auto py-3 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
              onClick={logOut}
            >
              <div className="flex items-center justify-between w-full">
                <div className="flex items-center gap-3">
                  <LogOut className="h-5 w-5" />
                  <span>Log Out</span>
                </div>
                <ChevronRight className="h-4 w-4" />
              </div>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>

  );
}

export default SettingTab;
