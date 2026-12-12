import { useState, useEffect, useContext } from "react"
import {
  Trash2,
  Copy,
  Check,
  ChevronRight,
  Pencil,
  Play,
  Radio,
  Plus,
  LayoutGrid,
  List,
  ArrowUp,
  ArrowDown,
  Layers,
  Hash,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import HomeSideBar from "./HomeSideBarComp"
import HomeHeaderComp from "./HomeHeaderComp"
import AddCaseDialog from "./AddCaseDialog"
import { UserContext, UserDispatchContext } from "../../context/UserContext"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Filter } from "../../lib/constants"
import { unflatten, flatten } from "flat"
import BuilderPage from "./Builder/BuilderPage"
import OnboardingOverlay from "../OnboardingOverlay"
import { HomeTeachingNotice } from "../TeachingNotice"
import { toast } from "sonner"
import {
  PGY_LEVELS,
  SUBSPECIALTIES,
  buildDemoDeck,
  enrichStudyForHotSeat,
  generateRoomCode,
  getLocalDemoStudies,
  inferCaseMetadata,
  loadLocalDeck,
  saveHostSession,
  saveLocalDeck,
} from "../../lib/hotSeatPresets"

export default function HomePage() {
  const [selectedSeries, setSelectedSeries] = useState(null)
  const [filter, setFilter] = useState(Filter.ALL)
  const [search, setSearch] = useState("")
  const [subspecialtyFilter, setSubspecialtyFilter] = useState("All")
  const [viewMode, setViewMode] = useState("table") // 'table' | 'grid'
  const [seriesList, setSeriesList] = useState([])
  const [displaySeriesList, setdisplaySeriesList] = useState([])
  const [roundsDeck, setRoundsDeck] = useState(() => loadLocalDeck())
  const { supabaseClient, userData } = useContext(UserContext).data
  const { userDispatch } = useContext(UserDispatchContext)

  const [rightPanelWidth, setRightPanelWidth] = useState(380)
  const [isResizingRight, setIsResizingRight] = useState(false)
  const [copyClicked, setCopyClicked] = useState(false)
  const [uploadedUrl, setUploadedUrl] = useState("")
  const minRightWidth = 260
  const maxRightWidth = 500

  // Join with code state
  const [joinCode, setJoinCode] = useState("")
  const [residentName, setResidentName] = useState(userData?.displayName || "")
  const [residentPgy, setResidentPgy] = useState(userData?.pgy || "")

  const [isEditing, setIsEditing] = useState(false)
  const [editName, setEditName] = useState("")
  const [editDescription, setEditDescription] = useState("")
  const [editVisibility, setEditVisibility] = useState("PRIVATE")
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    saveLocalDeck(roundsDeck)
  }, [roundsDeck])

  useEffect(() => {
    if (selectedSeries) {
      setEditName(selectedSeries.name || "")
      setEditDescription(selectedSeries.description || "")
      setEditVisibility(selectedSeries.visibility || "PRIVATE")
      setIsEditing(false)
    }
  }, [selectedSeries])

  const handleSave = async () => {
    if (!selectedSeries) return
    setIsSaving(true)
    try {
      const { error } = await supabaseClient
        .from("studies")
        .update({
          name: editName,
          description: editDescription,
          visibility: editVisibility,
        })
        .eq("id", selectedSeries.id)

      if (error) throw error

      const updated = {
        ...selectedSeries,
        name: editName,
        description: editDescription,
        visibility: editVisibility,
      }
      setSelectedSeries(updated)
      setIsEditing(false)
      getSeries()
    } catch (err) {
      console.error(err)
    } finally {
      setIsSaving(false)
    }
  }

  const handleUploadComplete = (url) => {
    setUploadedUrl(url)
    setSelectedSeries(null)
    getSeries()
  }

  useEffect(() => {
    const handleMouseMove = (e) => {
      const containerWidth = window.innerWidth
      const newWidth = Math.min(Math.max(containerWidth - e.clientX, minRightWidth), maxRightWidth)
      setRightPanelWidth(newWidth)
    }

    const handleMouseUp = () => {
      setIsResizingRight(false)
    }

    if (isResizingRight) {
      document.addEventListener("mousemove", handleMouseMove)
      document.addEventListener("mouseup", handleMouseUp)
      document.body.classList.add("resize-cursor")
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove)
      document.removeEventListener("mouseup", handleMouseUp)
      document.body.classList.remove("resize-cursor")
    }
  }, [isResizingRight])

  const handleDelete = async (series_id) => {
    try {
      const { error } = await supabaseClient.from("studies").delete().eq("id", series_id)
      if (error) throw error
      getSeries()
    } catch (error) {
      console.log(error)
    }
  }

  const getIframeURL = (url_params, preview = false) => {
    const rootUrl = `${window.location.origin}${window.location.pathname}`
    let searchString = ""
    try {
      if (url_params.startsWith("http")) {
        const url = new URL(url_params)
        searchString = url.search.substring(1)
      } else {
        searchString = url_params
      }
    } catch {
      searchString = url_params
    }

    let params = new URLSearchParams(searchString)
    const initialData = unflatten(Object.fromEntries(params))

    if (preview) {
      if (initialData.vd) {
        initialData.vd.forEach((vdItem) => {
          if (vdItem.s && vdItem.s.pf && vdItem.s.sf && vdItem.s.s && vdItem.s.e && vdItem.s.D) {
            let newD = vdItem.s.D * Math.floor((vdItem.s.e - vdItem.s.s) / (10 * vdItem.s.D))
            if (newD < 1) newD = 1
            vdItem.s.D = newD
          }
        })
      }
      const updatedFlatData = flatten(initialData)
      params = new URLSearchParams(updatedFlatData)
      params.set("preview", "true")
    }
    return `${rootUrl}?${params.toString()}`
  }

  const getSeries = async () => {
    try {
      let data = []
      let error = null

      if (filter === Filter.PUBLIC) {
        ({ data, error } = await supabaseClient
          .from("studies")
          .select("*")
          .eq("visibility", "PUBLIC"))
      } else if (filter === Filter.MYSTUDIES) {
        if (userData && !userData.is_anonymous) {
          ({ data, error } = await supabaseClient
            .from("studies")
            .select("*")
            .eq("owner", userData.id))
        }
      } else if (filter === Filter.ALL) {
        ({ data, error } = await supabaseClient.from("studies").select("*"))
      } else if (filter === Filter.DECK) {
        data = roundsDeck
      }

      if (error) throw error

      const sorted = (data || []).slice().sort((a, b) => {
        const da = new Date(a.last_accessed || a.created_at || 0).getTime()
        const db = new Date(b.last_accessed || b.created_at || 0).getTime()
        return db - da
      })

      const localDemos = (filter === Filter.ALL || filter === Filter.PUBLIC) ? getLocalDemoStudies() : []
      const combined = [...localDemos, ...sorted]

      setSeriesList(combined)
      setdisplaySeriesList(combined)
      if (window.innerWidth >= 768) {
        setSelectedSeries(combined[0] || null)
      } else {
        setSelectedSeries(null)
      }
    } catch (error) {
      console.log(error)
      if (filter === Filter.DECK) {
        setSeriesList(roundsDeck)
        setdisplaySeriesList(roundsDeck)
      } else if (filter === Filter.ALL || filter === Filter.PUBLIC) {
        const localDemos = getLocalDemoStudies()
        setSeriesList(localDemos)
        setdisplaySeriesList(localDemos)
        setSelectedSeries(localDemos[0] || null)
      }
    }
  }

  useEffect(() => {
    getSeries()
  }, [filter, userData?.id])

  useEffect(() => {
    const results = seriesList.filter((item) => {
      const matchesSearch = Object.values(item).some((value) =>
        value !== null && value !== undefined && value.toString().toLowerCase().includes(search.toLowerCase())
      )
      if (!matchesSearch) return false
      if (subspecialtyFilter === "All") return true
      const meta = inferCaseMetadata(item)
      return (item.subspecialty || meta.subspecialty) === subspecialtyFilter
    })
    setdisplaySeriesList(results)
  }, [search, seriesList, subspecialtyFilter])

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  useEffect(() => {
    setMobileMenuOpen(false)
  }, [filter])

  // ─── Hot Seat Launching Actions ───────────────────────────────────────────

  const launchHostSession = (deckToHost, { demo = false } = {}) => {
    const code = generateRoomCode()
    saveHostSession(code, {
      isHost: true,
      deck: deckToHost,
      currentCaseIndex: 0,
      revealed: false,
      showHistory: true,
      hotSeatUserId: null,
      timer: { durationSec: 0, running: false, endsAt: null, remainingSec: 0 },
      responsesByCase: {},
    })
    const url = `${window.location.origin}${window.location.pathname}?room=${code}&host=1${demo ? "&demo=1" : ""}`
    window.location.assign(url)
  }

  const handleLaunchDemo = () => {
    const demoDeck = buildDemoDeck()
    launchHostSession(demoDeck, { demo: true })
  }

  const handleHostSingleStudy = (study) => {
    if (!study?.url_params) {
      toast.error("This study has no viewer parameters")
      return
    }
    const enriched = enrichStudyForHotSeat(study, 0)
    launchHostSession([enriched], { demo: false })
  }

  const handleHostRoundsDeck = () => {
    if (roundsDeck.length === 0) {
      toast.error("Add at least one case to Today's Deck first")
      return
    }
    const enrichedDeck = roundsDeck.map((s, idx) => enrichStudyForHotSeat(s, idx))
    launchHostSession(enrichedDeck, { demo: false })
  }

  const handleJoinWithCode = (e) => {
    e?.preventDefault()
    const clean = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "")
    if (clean.length < 4) {
      toast.error("Enter the 5-letter room code shown on the conference screen")
      return
    }
    if (residentName.trim() || residentPgy) {
      userDispatch({
        type: "update_profile",
        payload: { name: residentName.trim(), pgy: residentPgy },
      })
    }
    const url = `${window.location.origin}${window.location.pathname}?room=${clean}`
    window.location.assign(url)
  }

  const isInDeck = (study) => roundsDeck.some((d) => d.id === study?.id || d.studyId === study?.id)

  const toggleInDeck = (study, e) => {
    e?.stopPropagation()
    if (!study) return
    if (isInDeck(study)) {
      setRoundsDeck((prev) => prev.filter((d) => d.id !== study.id && d.studyId !== study.id))
      toast.info(`Removed "${study.name}" from Today's Deck`)
    } else {
      const enriched = enrichStudyForHotSeat(study, roundsDeck.length)
      setRoundsDeck((prev) => [...prev, enriched])
      toast.success(`Added "${study.name}" to Today's Deck`)
    }
  }

  const moveDeckItem = (idx, dir) => {
    const target = idx + dir
    if (target < 0 || target >= roundsDeck.length) return
    setRoundsDeck((prev) => {
      const copy = [...prev]
      const [item] = copy.splice(idx, 1)
      copy.splice(target, 0, item)
      return copy
    })
  }

  const updateDeckItemField = (idx, field, value) => {
    setRoundsDeck((prev) => {
      const copy = [...prev]
      copy[idx] = { ...copy[idx], [field]: value }
      return copy
    })
  }

  const listToRender = filter === Filter.DECK ? roundsDeck : displaySeriesList

  return (
    <>
      <div className="flex h-screen bg-background relative text-foreground">
        <HomeSideBar
          filter={filter}
          setFilter={setFilter}
          mobileMenuOpen={mobileMenuOpen}
          setMobileMenuOpen={setMobileMenuOpen}
          deckCount={roundsDeck.length}
        />

        <div className="flex-1 flex flex-col overflow-hidden w-full">
          <HomeHeaderComp
            setSearch={setSearch}
            onUploadComplete={handleUploadComplete}
            setMobileMenuOpen={setMobileMenuOpen}
          />

          <div className="flex-1 flex overflow-hidden relative">
            {filter === Filter.BUILDER ? (
              <BuilderPage
                allSeries={seriesList}
                filteredSeries={displaySeriesList}
                uploadedUrl={uploadedUrl}
                onClearUpload={() => setUploadedUrl("")}
                onStudySaved={getSeries}
              />
            ) : (
              <>
                <div className="flex-1 overflow-auto p-5 md:p-6 w-full bg-slate-950/30 space-y-5">
                  {/* ─── HERO: ONE-CLICK MORNING ROUNDS ─── */}
                  <div className="rounded-2xl border border-slate-800/90 bg-gradient-to-br from-slate-900/90 via-slate-950 to-blue-950/30 p-5 md:p-6 shadow-xl">
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                      <div className="space-y-2 max-w-2xl">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/15 border border-blue-500/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-blue-300">
                          <Radio className="h-3 w-3" />
                          Morning Hot Seat Rounds
                        </span>
                        <h2 className="text-xl md:text-2xl font-bold tracking-tight text-white">
                          Host a Hot Seat session in one click
                        </h2>
                        <p className="text-xs md:text-sm text-slate-400 leading-relaxed">
                          Open unknown cases as the attending host, show the QR code for residents to join on their phones, call a resident to the hot seat, and press <strong className="text-slate-200">Space</strong> to reveal the answer box &amp; pearls.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        {roundsDeck.length > 0 && (
                          <Button
                            onClick={handleHostRoundsDeck}
                            className="bg-blue-600 hover:bg-blue-500 text-white font-semibold gap-2 shadow-lg shadow-blue-600/20"
                          >
                            <Layers className="h-4 w-4" />
                            Start Deck ({roundsDeck.length})
                          </Button>
                        )}
                        <Button
                          onClick={handleLaunchDemo}
                          className="bg-white hover:bg-slate-200 text-slate-950 font-semibold gap-2 shadow-lg"
                        >
                          <Play className="h-4 w-4 fill-current" />
                          Launch Demo
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* ─── JOIN WITH A CODE BAR ─── */}
                  <form
                    onSubmit={handleJoinWithCode}
                    className="rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-3 flex flex-col md:flex-row md:items-center gap-3"
                  >
                    <span className="text-xs font-medium text-slate-300 shrink-0">
                      Join with a code
                    </span>

                    <div className="flex flex-1 flex-wrap items-center gap-2 md:justify-end">
                      <Input
                        value={residentName}
                        onChange={(e) => setResidentName(e.target.value)}
                        placeholder="Your name (optional)"
                        className="h-9 w-full sm:w-40 text-xs bg-slate-950/70 border-slate-800 text-slate-100 placeholder:text-slate-500"
                      />
                      <select
                        value={residentPgy}
                        onChange={(e) => setResidentPgy(e.target.value)}
                        className="h-9 rounded-md border border-slate-800 bg-slate-950/70 px-2.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        aria-label="Training level"
                      >
                        <option value="">Role / PGY</option>
                        {PGY_LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>

                      <div className="relative flex-1 sm:flex-none sm:w-44">
                        <Hash className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <Input
                          value={joinCode}
                          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                          maxLength={8}
                          placeholder="ENTER CODE"
                          className="h-9 pl-8 text-xs font-mono tracking-widest uppercase bg-slate-950 border-slate-800 text-slate-100 placeholder:text-slate-500"
                        />
                      </div>

                      <Button
                        type="submit"
                        variant="secondary"
                        className="h-9 px-4 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700"
                      >
                        Join
                      </Button>
                    </div>
                  </form>

                  {/* ─── STUDIES / TODAY'S DECK HEADER & FILTERS ─── */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <h2 className="text-xl font-bold tracking-tight text-slate-100">
                          {filter === Filter.DECK ? "Today's Rounds Deck" : "Studies"}
                        </h2>
                        {filter === Filter.DECK && roundsDeck.length > 0 && (
                          <Button
                            size="sm"
                            onClick={handleHostRoundsDeck}
                            className="h-7 gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs"
                          >
                            <Radio className="h-3 w-3" />
                            Host Deck
                          </Button>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {!userData?.is_anonymous && filter !== Filter.DECK && (
                          <AddCaseDialog onStudyAdded={getSeries} />
                        )}
                        {filter !== Filter.DECK && (
                          <div className="flex items-center rounded-lg border border-slate-800 bg-slate-900/60 p-0.5">
                            <button
                              type="button"
                              onClick={() => setViewMode("grid")}
                              className={`p-1.5 rounded-md transition-colors ${
                                viewMode === "grid" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-200"
                              }`}
                              title="Card view"
                            >
                              <LayoutGrid className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setViewMode("table")}
                              className={`p-1.5 rounded-md transition-colors ${
                                viewMode === "table" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-200"
                              }`}
                              title="Table view"
                            >
                              <List className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Subspecialty Chips */}
                    {filter !== Filter.DECK && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {SUBSPECIALTIES.map((sub) => (
                          <button
                            key={sub}
                            type="button"
                            onClick={() => setSubspecialtyFilter(sub)}
                            className={`rounded-full px-3 py-1 text-[11px] font-medium border transition-colors ${
                              subspecialtyFilter === sub
                                ? "bg-blue-600/20 border-blue-500/40 text-blue-300"
                                : "bg-slate-900/50 border-slate-800 text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            {sub}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* ─── TODAY'S DECK EDITOR VIEW ─── */}
                  {filter === Filter.DECK ? (
                    roundsDeck.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-800 p-10 text-center space-y-3">
                        <Layers className="h-8 w-8 text-slate-500 mx-auto" />
                        <p className="text-sm font-medium text-slate-300">Your Morning Rounds Deck is empty</p>
                        <p className="text-xs text-slate-500 max-w-md mx-auto">
                          Browse Studies and click &ldquo;+ Rounds&rdquo; on any case to queue it for conference, or click Launch Demo above.
                        </p>
                        <Button variant="outline" size="sm" onClick={() => setFilter(Filter.ALL)}>
                          Browse Cases
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {roundsDeck.map((item, idx) => (
                          <div
                            key={item.id || idx}
                            onClick={() => setSelectedSeries(item)}
                            className={`rounded-xl border p-4 bg-slate-900/50 transition-all cursor-pointer space-y-3 ${
                              selectedSeries?.id === item.id
                                ? "border-blue-500/50 ring-1 ring-blue-500/40"
                                : "border-slate-800 hover:border-slate-700"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <span className="h-6 w-6 rounded-full bg-blue-600/20 text-blue-300 text-xs font-bold flex items-center justify-center">
                                  {idx + 1}
                                </span>
                                <span className="font-semibold text-sm text-white">{item.name}</span>
                                <span className="text-[10px] rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
                                  {item.modality}
                                </span>
                              </div>
                              <div className="flex items-center gap-1">
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7 text-slate-400 hover:text-white"
                                  disabled={idx === 0}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    moveDeckItem(idx, -1)
                                  }}
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7 text-slate-400 hover:text-white"
                                  disabled={idx === roundsDeck.length - 1}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    moveDeckItem(idx, 1)
                                  }}
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7 text-slate-400 hover:text-red-400"
                                  onClick={(e) => toggleInDeck(item, e)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2" onClick={(e) => e.stopPropagation()}>
                              <Input
                                value={item.clinicalHistory || ""}
                                onChange={(e) => updateDeckItemField(idx, "clinicalHistory", e.target.value)}
                                placeholder="Clinical stem (shown before Spacebar)..."
                                className="h-8 text-xs bg-slate-950 border-slate-800"
                              />
                              <Input
                                value={item.finalDiagnosis || ""}
                                onChange={(e) => updateDeckItemField(idx, "finalDiagnosis", e.target.value)}
                                placeholder="Final diagnosis (revealed on Spacebar)..."
                                className="h-8 text-xs bg-slate-950 border-slate-800"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  ) : viewMode === "table" ? (
                    /* ─── TABLE VIEW (matching reference screenshot) ─── */
                    <div className="rounded-xl border border-slate-800/80 bg-slate-950/40 overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-slate-800/80 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              <th className="py-2.5 px-3 w-10">#</th>
                              <th className="py-2.5 px-3">Name</th>
                              <th className="py-2.5 px-3 hidden sm:table-cell">Description</th>
                              <th className="py-2.5 px-3 hidden lg:table-cell">Category</th>
                              <th className="py-2.5 px-3 w-24">Access</th>
                              <th className="py-2.5 px-3 w-28 hidden md:table-cell">Date</th>
                              <th className="py-2.5 px-3 w-28 text-right">Rounds</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/50 text-xs">
                            {listToRender.map((series, index) => {
                              const selected = selectedSeries?.id === series.id
                              const meta = inferCaseMetadata(series)
                              const dateStr = series.last_accessed
                                ? new Date(series.last_accessed).toISOString().split("T")[0]
                                : series.created_at
                                  ? new Date(series.created_at).toISOString().split("T")[0]
                                  : "—"
                              const queued = isInDeck(series)

                              return (
                                <tr
                                  key={series.id || index}
                                  onClick={() => setSelectedSeries(series)}
                                  className={`cursor-pointer transition-colors ${
                                    selected
                                      ? "bg-blue-600/15 text-white"
                                      : "hover:bg-slate-900/60 text-slate-300"
                                  }`}
                                >
                                  <td className="py-2.5 px-3 text-slate-500 font-mono">{index + 1}</td>
                                  <td className="py-2.5 px-3 font-medium text-slate-100">{series.name}</td>
                                  <td className="py-2.5 px-3 text-slate-400 max-w-[240px] truncate hidden sm:table-cell">
                                    {series.description || "—"}
                                  </td>
                                  <td className="py-2.5 px-3 hidden lg:table-cell">
                                    <span className="inline-flex items-center rounded-md bg-slate-900 border border-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                                      {meta.subspecialty}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <span
                                      className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                        series.visibility === "PUBLIC"
                                          ? "bg-blue-500/15 text-blue-400 border border-blue-500/30"
                                          : "bg-red-500/15 text-red-400 border border-red-500/30"
                                      }`}
                                    >
                                      {series.visibility || "PUBLIC"}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-500 font-mono hidden md:table-cell">
                                    {dateStr}
                                  </td>
                                  <td className="py-2.5 px-3 text-right">
                                    <button
                                      type="button"
                                      onClick={(e) => toggleInDeck(series, e)}
                                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold border transition-colors ${
                                        queued
                                          ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                                          : "bg-slate-900 border-slate-800 text-slate-300 hover:border-blue-500/50 hover:text-blue-300"
                                      }`}
                                    >
                                      {queued ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                                      {queued ? "In Deck" : "Rounds"}
                                    </button>
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : (
                    /* ─── GRID VIEW ─── */
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {listToRender.map((series) => {
                        const queued = isInDeck(series)
                        return (
                          <Card
                            key={series.id}
                            className={`relative group cursor-pointer bg-slate-900/40 border-slate-800 hover:bg-slate-900/60 hover:border-slate-700 transition-all duration-200 ${
                              selectedSeries?.id === series.id ? "ring-1 ring-blue-500/50 border-blue-500/50" : ""
                            }`}
                            onClick={() => setSelectedSeries(series)}
                          >
                            {filter === Filter.MYSTUDIES ? (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity z-10 h-8 w-8"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleDelete(series.id)
                                }}
                                aria-label="Delete series"
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            ) : null}
                            <CardHeader className="pb-2">
                              <CardTitle className="text-base text-slate-100 font-semibold mb-1">
                                {series.name}
                              </CardTitle>
                              <CardDescription className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                                {series.description || "No description"}
                              </CardDescription>
                            </CardHeader>
                            <CardFooter className="pt-2 flex items-center justify-between text-xs text-muted-foreground">
                              <span>
                                {series.last_accessed
                                  ? new Date(series.last_accessed).toISOString().split("T")[0]
                                  : series.created_at
                                    ? new Date(series.created_at).toISOString().split("T")[0]
                                    : "Unknown date"}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => toggleInDeck(series, e)}
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold border ${
                                  queued
                                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                                    : "bg-slate-900 border-slate-800 text-slate-300"
                                }`}
                              >
                                {queued ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                                {queued ? "In Deck" : "Rounds"}
                              </button>
                            </CardFooter>
                          </Card>
                        )
                      })}
                    </div>
                  )}
                </div>

                {/* Desktop Resize Handle */}
                <div
                  className="w-px cursor-col-resize bg-slate-800 hover:bg-blue-500/40 transition-colors hidden md:block"
                  onMouseDown={() => setIsResizingRight(true)}
                />

                {/* Preview Panel */}
                <div
                  className={`bg-slate-950 border-l border-slate-800 overflow-hidden flex flex-col ${
                    selectedSeries || uploadedUrl ? "fixed inset-0 z-40 md:static md:z-auto" : "hidden md:flex"
                  }`}
                  style={{ width: window.innerWidth >= 768 ? `${rightPanelWidth}px` : "100%" }}
                >
                  <div className="md:hidden p-4 border-b flex items-center">
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setSelectedSeries(null)
                        setUploadedUrl("")
                      }}
                    >
                      <ChevronRight className="h-4 w-4 rotate-180 mr-2" />
                      Back to List
                    </Button>
                  </div>

                  {selectedSeries && (
                    <>
                      <div className="border-b bg-muted/20">
                        <div className="flex flex-col items-center text-center">
                          <div className="w-full aspect-square max-h-64 bg-black overflow-hidden border-b transition-colors">
                            <iframe
                              src={
                                selectedSeries?.url_params
                                  ? getIframeURL(selectedSeries?.url_params, true)
                                  : ""
                              }
                              title={`${selectedSeries.name}`}
                              className="w-full h-full border-0"
                              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                            ></iframe>
                          </div>

                          <div className="p-4 w-full text-left">
                            {isEditing ? (
                              <div className="space-y-4">
                                <Input
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  className="font-bold text-lg h-9 bg-slate-900 border-slate-700 text-slate-100"
                                  placeholder="Case Name"
                                />
                                <div className="flex items-center space-x-2 mt-2">
                                  <Switch
                                    checked={editVisibility === "PUBLIC"}
                                    onCheckedChange={(checked) => setEditVisibility(checked ? "PUBLIC" : "PRIVATE")}
                                  />
                                  <Label className="text-[10px] text-slate-400 uppercase font-semibold tracking-wider">
                                    Public (anyone can view)
                                  </Label>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-start justify-between">
                                <div>
                                  <h3 className="text-lg font-bold tracking-tight text-slate-100">
                                    {selectedSeries.name}
                                  </h3>
                                  <div className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground mt-2 flex items-center gap-2">
                                    {selectedSeries.visibility === "PUBLIC" ? (
                                      <span className="bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded border border-blue-500/30">
                                        PUBLIC
                                      </span>
                                    ) : (
                                      <span className="bg-red-500/20 text-red-500 px-2 py-0.5 rounded border border-red-500/30">
                                        PRIVATE
                                      </span>
                                    )}
                                    <span className="bg-slate-800 text-slate-300 px-2 py-0.5 rounded">
                                      {inferCaseMetadata(selectedSeries).subspecialty}
                                    </span>
                                  </div>
                                </div>
                                {filter === Filter.MYSTUDIES && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => setIsEditing(true)}
                                    className="h-8 w-8 text-slate-400 hover:text-slate-100 hover:bg-slate-800 ml-4 rounded-full"
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="space-y-2.5 p-4 pt-0">
                          <Button
                            className="w-full bg-white text-slate-950 hover:bg-slate-200 font-semibold gap-2"
                            onClick={() => handleHostSingleStudy(selectedSeries)}
                          >
                            <Radio className="h-4 w-4" />
                            Host Hot Seat Room
                          </Button>

                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              className="flex-1 text-xs border-slate-800 bg-slate-900/60 hover:bg-slate-800"
                              onClick={(e) => toggleInDeck(selectedSeries, e)}
                            >
                              {isInDeck(selectedSeries) ? "Remove from Deck" : "+ Add to Deck"}
                            </Button>
                            <Button
                              variant="outline"
                              className="flex-1 text-xs border-slate-800 bg-slate-900/60 hover:bg-slate-800"
                              onClick={() => {
                                window.open(
                                  selectedSeries?.url_params ? getIframeURL(selectedSeries?.url_params) : "",
                                  "_blank"
                                )
                              }}
                            >
                              Solo Viewer
                            </Button>
                          </div>

                          <div className="flex gap-2 pt-1">
                            <Input
                              value={
                                selectedSeries?.url_params ? getIframeURL(selectedSeries?.url_params) : ""
                              }
                              readOnly
                              className="bg-slate-900/50 border-slate-800 text-slate-300 text-xs h-9"
                            />
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-9 w-9 text-slate-400 hover:text-slate-100 border border-slate-800 hover:bg-slate-900"
                              onClick={() => {
                                navigator.clipboard.writeText(
                                  selectedSeries?.url_params ? getIframeURL(selectedSeries?.url_params) : ""
                                )
                                setCopyClicked(true)
                                setTimeout(() => setCopyClicked(false), 1800)
                              }}
                            >
                              {copyClicked ? <Check className="h-4" /> : <Copy className="h-4" />}
                            </Button>
                          </div>
                        </div>
                      </div>

                      <ScrollArea className="flex-1 bg-slate-950/20">
                        <div className="p-5">
                          <div className="flex items-center justify-between mb-3">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                              Description
                            </h4>
                            {isEditing && (
                              <div className="flex gap-2">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setIsEditing(false)}
                                  className="h-8 px-3 text-xs"
                                >
                                  Cancel
                                </Button>
                                <Button size="sm" onClick={handleSave} disabled={isSaving} className="h-8 px-4 text-xs">
                                  Save
                                </Button>
                              </div>
                            )}
                          </div>
                          {isEditing ? (
                            <Textarea
                              value={editDescription}
                              onChange={(e) => setEditDescription(e.target.value)}
                              className="text-sm bg-slate-900 border-slate-700 text-slate-200 min-h-[120px]"
                              placeholder="Add clinical history or case notes..."
                            />
                          ) : (
                            <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
                              {selectedSeries.description || "No description provided."}
                            </p>
                          )}
                        </div>
                      </ScrollArea>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
          <HomeTeachingNotice />
        </div>
      </div>
      <OnboardingOverlay page="home" />
    </>
  )
}
