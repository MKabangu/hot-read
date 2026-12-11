import { Button } from "@/components/ui/button"
import { ZoomIn, Contrast, Move, ArrowDownUp, Bolt, PenTool } from "lucide-react";
import { useEffect, useContext, useState } from "react";
import { DataDispatchContext, DataContext } from '../context/DataContext.jsx';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem
} from "@/components/ui/dropdown-menu"

function Tools() {
    const { dispatch } = useContext(DataDispatchContext);
    const { toolSelected } = useContext(DataContext).data;

    const [position, setPosition] = useState("scroll")
    const [modelDropdown, setModelDropdown] = useState(false)

    const selectTool = (value) => {
        setPosition(value)
        dispatch({ type: 'select_tool', payload: value })
    }

    useEffect(() => {
        setPosition(toolSelected);
    }, [toolSelected]);

    const userAgent = typeof window.navigator === 'undefined' ? '' : navigator.userAgent;
    const mobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);

    if (!mobile) {
        const desktopTools = [
            { id: "scroll", label: "Scroll", icon: ArrowDownUp },
            { id: "window", label: "Window/Level", icon: Contrast },
            { id: "zoom", label: "Zoom", icon: ZoomIn },
            { id: "pan", label: "Pan", icon: Move },
            { id: "pen", label: "Disappearing Ink Pen", icon: PenTool },
        ];

        return (
            <div className="fixed left-3 top-3 z-40 flex flex-col gap-1 rounded-xl border border-slate-700/80 bg-slate-950/85 p-1 shadow-xl backdrop-blur-md">
                {desktopTools.map((t) => {
                    const Icon = t.icon;
                    const active = position === t.id;
                    return (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => selectTool(t.id)}
                            title={t.label}
                            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                                active
                                    ? t.id === "pen"
                                        ? "bg-cyan-500 text-slate-950 shadow"
                                        : "bg-blue-600 text-white shadow"
                                    : "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                            }`}
                        >
                            <Icon className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                    );
                })}
            </div>
        );
    }

    return (
        <DropdownMenu modal={false} open={modelDropdown} onOpenChange={() => setModelDropdown(!modelDropdown)}>
            <DropdownMenuTrigger asChild>
                <Button
                    size="icon"
                    variant="ghost"
                    className="fixed left-3 top-3 z-40 h-9 w-9 rounded-xl border border-slate-700/80 bg-slate-950/85 text-slate-100 hover:bg-slate-800 backdrop-blur-md"
                >
                    <Bolt strokeWidth={1.5} className="h-4 w-4" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56 bg-slate-950 border-slate-800 text-slate-100">
                <DropdownMenuRadioGroup value={position} onValueChange={selectTool}>
                    <DropdownMenuRadioItem value="window">
                        <Contrast strokeWidth={1.25} className="mr-2 h-4 w-4" />
                        <span>Window/Level</span>
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="zoom">
                        <ZoomIn strokeWidth={1.25} className="mr-2 h-4 w-4" />
                        <span>Zoom &amp; Pan</span>
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="scroll">
                        <ArrowDownUp strokeWidth={1.25} className="mr-2 h-4 w-4" />
                        <span>Scroll</span>
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="pen">
                        <PenTool strokeWidth={1.25} className="mr-2 h-4 w-4 text-cyan-400" />
                        <span>Ink Pen</span>
                    </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export default Tools;
