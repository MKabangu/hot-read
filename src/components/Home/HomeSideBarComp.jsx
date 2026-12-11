import { useState, useEffect, useContext } from "react"
import { Home, Settings, Globe, Monitor, X, Layers, Radio } from "lucide-react"
import { Filter } from "../../lib/constants"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
    Dialog,
    DialogContent,
    DialogTitle
} from "@/components/ui/dialog"
import SettingTab from "../SettingTab.jsx"
import { UploadGuideDialog } from "./UploadGuideDialog"
import { UserContext } from "../../context/UserContext"

function HomeSideBar({ filter, setFilter, mobileMenuOpen, setMobileMenuOpen, deckCount = 0 }) {
    const [leftPanelWidth, setLeftPanelWidth] = useState(240)
    const [open, setOpen] = useState(false)
    const { userData } = useContext(UserContext).data;

    const [isResizingLeft, setIsResizingLeft] = useState(false)

    const minLeftWidth = 180
    const maxLeftWidth = 360

    useEffect(() => {
        document.documentElement.classList.add("dark")
    }, [])

    useEffect(() => {
        const handleMouseMove = (e) => {
            const newWidth = Math.min(Math.max(e.clientX, minLeftWidth), maxLeftWidth)
            setLeftPanelWidth(newWidth)
        }

        const handleMouseUp = () => {
            setIsResizingLeft(false)
        }

        if (isResizingLeft) {
            document.addEventListener("mousemove", handleMouseMove)
            document.addEventListener("mouseup", handleMouseUp)
            document.body.classList.add("resize-cursor")
        }

        return () => {
            document.removeEventListener("mousemove", handleMouseMove)
            document.removeEventListener("mouseup", handleMouseUp)
            document.body.classList.remove("resize-cursor")
        }
    }, [isResizingLeft])

    return (
        <>
            {mobileMenuOpen && (
                <div
                    className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm md:hidden"
                    onClick={() => setMobileMenuOpen(false)}
                />
            )}

            <div
                className={cn(
                    "bg-slate-950 border-r border-slate-800 flex flex-col transition-transform duration-300 ease-in-out md:translate-x-0",
                    "fixed inset-y-0 left-0 z-50 w-64 md:static md:z-auto",
                    mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
                )}
                style={{ width: (window.innerWidth >= 768) ? `${leftPanelWidth}px` : undefined }}
            >
                <div className="p-4">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-2">
                            <div className="h-7 w-7 rounded-lg bg-blue-600/20 border border-blue-500/40 flex items-center justify-center">
                                <Radio className="h-4 w-4 text-blue-400" />
                            </div>
                            <div>
                                <h1 className="text-base font-bold text-slate-100 tracking-tight leading-none">HotRead</h1>
                                <span className="text-[10px] font-medium text-blue-400 uppercase tracking-wider">Morning Rounds</span>
                            </div>
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="md:hidden text-slate-400 hover:text-slate-100"
                            onClick={() => setMobileMenuOpen(false)}
                        >
                            <X className="h-4 w-4" />
                        </Button>
                    </div>

                    <nav className="space-y-1.5">
                        <Button
                            variant="ghost"
                            onClick={() => setFilter(Filter.ALL)}
                            className={cn("w-full justify-start text-xs font-medium transition-all",
                                filter === Filter.ALL
                                    ? "bg-blue-600/10 text-blue-400 border border-blue-500/20"
                                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/50",
                            )}>
                            <Home className="mr-2.5 h-4 w-4" />
                            All Cases
                        </Button>

                        <Button
                            onClick={() => setFilter(Filter.DECK)}
                            variant="ghost"
                            className={cn("w-full justify-between text-xs font-medium transition-all",
                                filter === Filter.DECK
                                    ? "bg-blue-600/10 text-blue-400 border border-blue-500/20"
                                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/50",
                            )}>
                            <span className="flex items-center">
                                <Layers className="mr-2.5 h-4 w-4" />
                                Today&apos;s Deck
                            </span>
                            {deckCount > 0 && (
                                <span className="rounded-full bg-blue-600/25 border border-blue-500/40 px-1.5 py-0.5 text-[10px] font-bold text-blue-300">
                                    {deckCount}
                                </span>
                            )}
                        </Button>

                        <Button
                            onClick={() => setFilter(Filter.PUBLIC)}
                            variant="ghost"
                            className={cn("w-full justify-start text-xs font-medium transition-all",
                                filter === Filter.PUBLIC
                                    ? "bg-blue-600/10 text-blue-400 border border-blue-500/20"
                                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/50",
                            )}>
                            <Globe className="mr-2.5 h-4 w-4" />
                            Public Library
                        </Button>

                        {!userData || userData.is_anonymous ? null : (
                            <Button
                                onClick={() => setFilter(Filter.MYSTUDIES)}
                                variant="ghost"
                                className={cn("w-full justify-start text-xs font-medium transition-all",
                                    filter === Filter.MYSTUDIES
                                        ? "bg-blue-600/10 text-blue-400 border border-blue-500/20"
                                        : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/50",
                                )}>
                                <Monitor className="mr-2.5 h-4 w-4" />
                                My Cases
                            </Button>
                        )}
                    </nav>
                </div>

                <div className="mt-auto p-4 border-t border-slate-800 space-y-1">
                    <UploadGuideDialog triggerVariant="sidebar" />
                    {userData && (
                        <Dialog open={open} onOpenChange={setOpen}>
                            <Button onClick={() => setOpen(true)} variant="ghost" className="w-full justify-start text-xs font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-900/50">
                                <Settings className="mr-2.5 h-4 w-4" />
                                Settings
                            </Button>
                            <DialogTitle className="hidden">Settings</DialogTitle>
                            <DialogContent className="sm:max-w-md p-0 rounded-2xl shadow-xl overflow-hidden border-0 bg-slate-950">
                                <SettingTab />
                            </DialogContent>
                        </Dialog>
                    )}
                </div>
            </div>

            <div
                className="w-1 cursor-col-resize bg-transparent hover:bg-blue-500/20 active:bg-blue-500/40 transition-colors hidden md:block"
                onMouseDown={() => setIsResizingLeft(true)}
            />
        </>
    )
}

export default HomeSideBar;
