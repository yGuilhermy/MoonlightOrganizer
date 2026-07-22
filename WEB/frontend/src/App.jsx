import { useState, useEffect } from 'react'
import { 
  Plus, Trash2, Edit, ArrowUp, ArrowDown, Monitor, Shield, 
  Settings, X, Loader2, Sparkles, Folder, ExternalLink, 
  RotateCw, Check, AlertTriangle, AlertCircle, ChevronDown, ChevronUp
} from 'lucide-react'

function App() {
  const [games, setGames] = useState([])
  const [shortcuts, setShortcuts] = useState([])
  const [activeTab, setActiveTab] = useState('games')
  const [showModal, setShowModal] = useState(false)
  const [editingGame, setEditingGame] = useState(null)
  const [showSettings, setShowSettings] = useState(false)
  const [sgdbKey, setSgdbKey] = useState('')
  const [apolloDir, setApolloDir] = useState('C:\\Program Files\\Apollo\\config')
  const [showInitialSetup, setShowInitialSetup] = useState(false)
  const [setupApolloDir, setSetupApolloDir] = useState('C:\\Program Files\\Apollo\\config')
  const [setupSgdbKey, setSetupSgdbKey] = useState('')
  const [isScanning, setIsScanning] = useState(false)
  const [isRestarting, setIsRestarting] = useState(false)
  const [notification, setNotification] = useState(null)
  
  const [formName, setFormName] = useState('')
  const [formCmd, setFormCmd] = useState('')
  const [formImage, setFormImage] = useState('')
  const [formElevated, setFormElevated] = useState(false)
  const [formVirtual, setFormVirtual] = useState(false)

  const getServiceName = (dirPath) => {
    const d = (dirPath || '').toLowerCase()
    if (d.includes('sunshine')) return 'Sunshine'
    if (d.includes('moonlight')) return 'Moonlight'
    return 'Apollo'
  }
  const currentServiceName = getServiceName(apolloDir)

  const [formAllowClientCmd, setFormAllowClientCmd] = useState(true)
  const [formAutoDetach, setFormAutoDetach] = useState(true)
  const [formExcludePrep, setFormExcludePrep] = useState(false)
  const [formExcludeState, setFormExcludeState] = useState(false)
  const [formExitTimeout, setFormExitTimeout] = useState(5)
  const [formGamepad, setFormGamepad] = useState('')
  const [formOutput, setFormOutput] = useState('')
  const [formPerClient, setFormPerClient] = useState(false)
  const [formScaleFactor, setFormScaleFactor] = useState(100)
  const [formTerminateOnPause, setFormTerminateOnPause] = useState(false)
  const [formUseAppIdentity, setFormUseAppIdentity] = useState(false)
  const [formWaitAll, setFormWaitAll] = useState(true)
  
  const [showExtendedSettings, setShowExtendedSettings] = useState(false)
  
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState({ steam: [], steamgriddb: [] })
  const [isSearchingCovers, setIsSearchingCovers] = useState(false)
  const [isDownloadingCover, setIsDownloadingCover] = useState(false)

  const [backups, setBackups] = useState([])
  const [isBackingUp, setIsBackingUp] = useState(false)
  const [isRestoring, setIsRestoring] = useState(false)

  const [shortcutSearch, setShortcutSearch] = useState('')
  const [launcherGames, setLauncherGames] = useState([])
  const [isScanningLaunchers, setIsScanningLaunchers] = useState(false)
  const [launcherSearch, setLauncherSearch] = useState('')

  const handleScanLaunchers = async () => {
    setIsScanningLaunchers(true)
    try {
      const res = await fetch('/api/scan/launchers')
      if (res.ok) {
        const data = await res.json()
        setLauncherGames(data)
        if (data.length === 0) {
          showNotify('Nenhum jogo encontrado nos lançadores registrados', 'info')
        } else {
          showNotify(`${data.length} jogos detectados nos lançadores`)
        }
      } else {
        showNotify('Erro ao escanear lançadores', 'error')
      }
    } catch {
      showNotify('Erro de conexão', 'error')
    } finally {
      setIsScanningLaunchers(false)
    }
  }

  const [duplicateData, setDuplicateData] = useState(null)

  const isAlreadyAdded = (name, cmd) => {
    if (!name) return false
    return games.some(g => 
      g.name.toLowerCase() === name.toLowerCase() || 
      (cmd && g.cmd.replace(/"/g, '').toLowerCase() === cmd.replace(/"/g, '').toLowerCase())
    )
  }

  useEffect(() => {
    fetchGames()
    fetchSettings()
  }, [])

  useEffect(() => {
    if (showSettings) {
      fetchBackups()
    }
  }, [showSettings])

  useEffect(() => {
    const checkNotifications = async () => {
      try {
        const res = await fetch('/api/notifications')
        if (res.ok) {
          const data = await res.json()
          data.forEach(notif => {
            if (notif.type === 'game_removed') {
              showNotify(`Jogo "${notif.game_name}" removido automaticamente (caminho inválido)`, 'info')
              fetchGames()
            }
          })
        }
      } catch {}
    }

    checkNotifications()
    const interval = setInterval(checkNotifications, 5000)
    return () => clearInterval(interval)
  }, [])

  const showNotify = (message, type = 'success') => {
    setNotification({ message, type })
    setTimeout(() => setNotification(null), 5000)
  }

  const fetchGames = async () => {
    try {
      const res = await fetch('/api/apps')
      if (res.ok) {
        const data = await res.json()
        setGames(data)
      } else {
        showNotify('Erro ao carregar jogos', 'error')
      }
    } catch {
      showNotify('Erro de conexão ao buscar jogos', 'error')
    }
  }

  const fetchSettings = async () => {
    try {
      const res = await fetch('/api/settings')
      if (res.ok) {
        const data = await res.json()
        setSgdbKey(data.sgdb_key || '')
        setApolloDir(data.apollo_dir || '')
        if (data.needs_setup) {
          setGames([])
          setShowInitialSetup(true)
          setSetupApolloDir(data.apollo_dir || 'C:\\Program Files\\Apollo\\config')
          setSetupSgdbKey(data.sgdb_key || '')
        }
      }
    } catch {}
  }

  const handleCompleteSetup = async (e) => {
    e.preventDefault()
    if (!setupApolloDir.trim()) {
      showNotify('O diretório do Apollo/Sunshine é obrigatório', 'error')
      return
    }
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sgdb_key: setupSgdbKey, apollo_dir: setupApolloDir })
      })
      if (res.ok) {
        showNotify('Configuração inicial concluída e backup criado!')
        setShowInitialSetup(false)
        setApolloDir(setupApolloDir)
        setSgdbKey(setupSgdbKey)
        fetchGames()
      } else {
        showNotify('Erro ao salvar configuração inicial', 'error')
      }
    } catch {
      showNotify('Erro de conexão ao salvar', 'error')
    }
  }

  const saveSettings = async () => {
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sgdb_key: sgdbKey, apollo_dir: apolloDir })
      })
      if (res.ok) {
        showNotify('Configurações salvas')
        setShowSettings(false)
        fetchGames()
      } else {
        showNotify('Erro ao salvar configurações', 'error')
      }
    } catch {
      showNotify('Erro de conexão', 'error')
    }
  }

  const saveAllGames = async (updatedGames) => {
    try {
      const res = await fetch('/api/apps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedGames)
      })
      if (res.ok) {
        setGames(updatedGames)
        return true
      }
      showNotify('Erro ao salvar jogos', 'error')
      return false
    } catch {
      showNotify('Erro de conexão', 'error')
      return false
    }
  }

  const handleRestartService = async () => {
    setIsRestarting(true)
    try {
      const res = await fetch('/api/restart-service', { method: 'POST' })
      const data = await res.json()
      if (res.ok) {
        showNotify(data.message || 'Serviço reiniciado')
      } else {
        showNotify(data.detail || 'Erro ao reiniciar serviço', 'error')
      }
    } catch {
      showNotify('Erro de conexão com o servidor', 'error')
    } finally {
      setIsRestarting(false)
    }
  }

  const handleScanShortcuts = async () => {
    setIsScanning(true)
    try {
      const res = await fetch('/api/shortcuts')
      if (res.ok) {
        const data = await res.json()
        setShortcuts(data)
        if (data.length === 0) {
          showNotify('Nenhum atalho encontrado no Desktop', 'info')
        } else {
          showNotify(`${data.length} atalhos detectados`)
        }
      } else {
        showNotify('Erro ao escanear atalhos', 'error')
      }
    } catch {
      showNotify('Erro de conexão', 'error')
    } finally {
      setIsScanning(false)
    }
  }

  const fetchBackups = async () => {
    try {
      const res = await fetch('/api/backups')
      if (res.ok) {
        const data = await res.json()
        setBackups(data)
      }
    } catch {}
  }

  const handleCreateBackup = async () => {
    setIsBackingUp(true)
    try {
      const res = await fetch('/api/backup', { method: 'POST' })
      if (res.ok) {
        showNotify('Backup criado com sucesso')
        fetchBackups()
      } else {
        showNotify('Erro ao criar backup', 'error')
      }
    } catch {
      showNotify('Erro de conexão', 'error')
    } finally {
      setIsBackingUp(false)
    }
  }

  const handleRestoreBackup = async (filename) => {
    if (!window.confirm('Tem certeza que deseja restaurar este backup? Isso substituirá as configurações de jogos atuais.')) return
    setIsRestoring(true)
    try {
      const res = await fetch('/api/backups/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename })
      })
      if (res.ok) {
        showNotify('Backup restaurado com sucesso')
        fetchGames()
        setShowSettings(false)
      } else {
        showNotify('Erro ao restaurar backup', 'error')
      }
    } catch {
      showNotify('Erro de conexão', 'error')
    } finally {
      setIsRestoring(false)
    }
  }

  const handleOpenAdd = () => {
    setEditingGame(null)
    setFormName('')
    setFormCmd('')
    setFormImage('')
    setFormElevated(false)
    setFormVirtual(false)
    setFormAllowClientCmd(true)
    setFormAutoDetach(true)
    setFormExcludePrep(false)
    setFormExcludeState(false)
    setFormExitTimeout(5)
    setFormGamepad('')
    setFormOutput('')
    setFormPerClient(false)
    setFormScaleFactor(100)
    setFormTerminateOnPause(false)
    setFormUseAppIdentity(false)
    setFormWaitAll(true)
    setShowExtendedSettings(false)
    setSearchResults({ steam: [], steamgriddb: [] })
    setSearchQuery('')
    setShowModal(true)
  }

  const handleOpenEdit = (game) => {
    setEditingGame(game)
    setFormName(game.name)
    setFormCmd(game.cmd)
    setFormImage(game.image_path)
    setFormElevated(game.elevated)
    setFormVirtual(game.virtual_display)
    setFormAllowClientCmd(game.allow_client_commands !== undefined ? game.allow_client_commands : true)
    setFormAutoDetach(game.auto_detach !== undefined ? game.auto_detach : true)
    setFormExcludePrep(game.exclude_global_prep_cmd || false)
    setFormExcludeState(game.exclude_global_state_cmd || false)
    setFormExitTimeout(game.exit_timeout !== undefined ? game.exit_timeout : 5)
    setFormGamepad(game.gamepad || '')
    setFormOutput(game.output || '')
    setFormPerClient(game.per_client_app_identity || false)
    setFormScaleFactor(game.scale_factor !== undefined ? game.scale_factor : 100)
    setFormTerminateOnPause(game.terminate_on_pause || false)
    setFormUseAppIdentity(game.use_app_identity || false)
    setFormWaitAll(game.wait_all !== undefined ? game.wait_all : true)
    setShowExtendedSettings(false)
    setSearchResults({ steam: [], steamgriddb: [] })
    setSearchQuery(game.name)
    setShowModal(true)
  }

  const handleOpenEditFromCard = (game, e) => {
    e.stopPropagation()
    handleOpenEdit(game)
  }

  const handleDeleteFromCard = (game, e) => {
    e.stopPropagation()
    handleDeleteGame(game)
  }

  const handleOpenEditFromImport = (shortcut) => {
    setEditingGame(null)
    setFormName(shortcut.name)
    setFormCmd(shortcut.cmd)
    setFormImage('')
    setFormElevated(shortcut.elevated)
    setFormVirtual(false)
    setFormAllowClientCmd(true)
    setFormAutoDetach(true)
    setFormExcludePrep(false)
    setFormExcludeState(false)
    setFormExitTimeout(5)
    setFormGamepad('')
    setFormOutput('')
    setFormPerClient(false)
    setFormScaleFactor(100)
    setFormTerminateOnPause(false)
    setFormUseAppIdentity(false)
    setFormWaitAll(true)
    setShowExtendedSettings(false)
    setSearchResults({ steam: [], steamgriddb: [] })
    setSearchQuery(shortcut.name)
    setShowModal(true)
    handleSearchCovers(shortcut.name)
  }

  const handleSearchCovers = async (q) => {
    const queryTerm = q || searchQuery
    if (!queryTerm) return
    setIsSearchingCovers(true)
    try {
      const res = await fetch(`/api/search-covers?query=${encodeURIComponent(queryTerm)}`)
      if (res.ok) {
        const data = await res.json()
        setSearchResults(data)
      }
    } catch {
      showNotify('Erro ao buscar capas', 'error')
    } finally {
      setIsSearchingCovers(false)
    }
  }

  const handleDownloadCover = async (url) => {
    setIsDownloadingCover(true)
    try {
      const res = await fetch('/api/download-cover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, game_name: formName })
      })
      if (res.ok) {
        const data = await res.json()
        setFormImage(data.image_path)
        showNotify('Capa selecionada com sucesso')
      } else {
        showNotify('Falha ao baixar capa', 'error')
      }
    } catch {
      showNotify('Erro de conexão ao baixar capa', 'error')
    } finally {
      setIsDownloadingCover(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formName || !formCmd) {
      showNotify('Nome e Comando são obrigatórios', 'error')
      return
    }

    const itemData = {
      name: formName,
      cmd: formCmd,
      image_path: formImage,
      elevated: formElevated,
      virtual_display: formVirtual,
      uuid: editingGame ? editingGame.uuid : null,
      allow_client_commands: formAllowClientCmd,
      auto_detach: formAutoDetach,
      exclude_global_prep_cmd: formExcludePrep,
      exclude_global_state_cmd: formExcludeState,
      exit_timeout: parseInt(formExitTimeout) || 5,
      gamepad: formGamepad,
      output: formOutput,
      per_client_app_identity: formPerClient,
      scale_factor: parseInt(formScaleFactor) || 100,
      terminate_on_pause: formTerminateOnPause,
      use_app_identity: formUseAppIdentity,
      wait_all: formWaitAll
    }

    if (!editingGame) {
      const duplicateIndex = games.findIndex(g => g.name.toLowerCase() === formName.toLowerCase())
      if (duplicateIndex !== -1) {
        setDuplicateData({ itemData, duplicateIndex })
        return
      }
    }

    let updatedList = [...games]
    if (editingGame) {
      updatedList = updatedList.map(g => g.uuid === editingGame.uuid ? itemData : g)
    } else {
      updatedList.push(itemData)
    }

    const success = await saveAllGames(updatedList)
    if (success) {
      showNotify(editingGame ? 'Jogo atualizado' : 'Jogo adicionado')
      setShowModal(false)
    }
  }

  const handleResolveDuplicate = async (option) => {
    if (!duplicateData) return
    const { itemData, duplicateIndex } = duplicateData
    let updatedList = [...games]

    if (option === 'overwrite') {
      itemData.uuid = updatedList[duplicateIndex].uuid
      updatedList[duplicateIndex] = itemData
    } else if (option === 'new') {
      itemData.uuid = null
      updatedList.push(itemData)
    }

    setDuplicateData(null)
    const success = await saveAllGames(updatedList)
    if (success) {
      showNotify(option === 'overwrite' ? 'Configurações substituídas' : 'Nova entrada adicionada')
      setShowModal(false)
    }
  }

  const handleDeleteGame = async (game) => {
    if (!window.confirm(`Tem certeza que deseja excluir "${game.name}"?`)) return
    const updatedList = games.filter(g => g.uuid !== game.uuid)
    const success = await saveAllGames(updatedList)
    if (success) {
      showNotify('Jogo excluído com sucesso')
    }
  }

  const moveGame = async (index, direction, e) => {
    e.stopPropagation()
    const newIndex = index + direction
    if (newIndex < 0 || newIndex >= games.length) return
    const updatedList = [...games]
    const temp = updatedList[index]
    updatedList[index] = updatedList[newIndex]
    updatedList[newIndex] = temp
    await saveAllGames(updatedList)
  }

  return (
    <div className="min-h-screen bg-black text-neutral-100 flex flex-col font-sans">
      <header className="border-b border-neutral-900 bg-neutral-950/80 backdrop-blur sticky top-0 z-40 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-md bg-white text-black flex items-center justify-center font-bold text-lg tracking-wider">
            M
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white leading-none">Moonlight Organizer</h1>
            <p className="text-xs text-neutral-400 mt-1">Administração de Jogos do {currentServiceName}</p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <button 
            onClick={() => setShowSettings(true)}
            className="p-2 text-neutral-400 hover:text-white rounded-md border border-neutral-800 hover:border-neutral-700 bg-neutral-900/50 transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>
          
          <button
            onClick={handleRestartService}
            disabled={isRestarting}
            className="flex items-center space-x-2 px-3 py-1.5 text-xs bg-white text-black font-semibold rounded-md hover:bg-neutral-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isRestarting ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Reiniciando...</span>
              </>
            ) : (
              <>
                <RotateCw className="w-3 h-3" />
                <span>Reiniciar {currentServiceName}</span>
              </>
            )}
          </button>
        </div>
      </header>

      {notification && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center space-x-3 px-4 py-3 rounded-lg shadow-2xl border text-sm animate-in fade-in slide-in-from-bottom-5 duration-300 bg-neutral-950 border-neutral-800">
          {notification.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-500" />
          ) : notification.type === 'info' ? (
            <AlertTriangle className="w-4 h-4 text-yellow-500" />
          ) : (
            <Check className="w-4 h-4 text-green-500" />
          )}
          <span className="text-neutral-200">{notification.message}</span>
        </div>
      )}

      <main className="flex-1 w-full p-6 flex flex-col space-y-6">
        <div className="flex items-center justify-between border-b border-neutral-900 pb-3">
          <div className="flex space-x-1">
            <button
              onClick={() => setActiveTab('games')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'games' 
                  ? 'bg-neutral-900 text-white border border-neutral-800' 
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Jogos Cadastrados ({games.length})
            </button>
            <button
              onClick={() => {
                setActiveTab('shortcuts')
                if (shortcuts.length === 0) handleScanShortcuts()
              }}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'shortcuts' 
                  ? 'bg-neutral-900 text-white border border-neutral-800' 
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Importar Atalhos
            </button>
            <button
              onClick={() => {
                setActiveTab('launchers')
                if (launcherGames.length === 0) handleScanLaunchers()
              }}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'launchers' 
                  ? 'bg-neutral-900 text-white border border-neutral-800' 
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Escanear Lançadores
            </button>
          </div>

          {activeTab === 'games' && (
            <button
              onClick={handleOpenAdd}
              className="flex items-center space-x-2 px-3 py-1.5 text-xs bg-neutral-900 text-white font-medium rounded-md border border-neutral-800 hover:bg-neutral-850 hover:border-neutral-700 transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar Jogo</span>
            </button>
          )}
        </div>

        {activeTab === 'games' && (
          games.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center border border-dashed border-neutral-800 rounded-xl bg-neutral-950/20">
              <Folder className="w-12 h-12 text-neutral-700 mb-4" />
              <h3 className="text-lg font-medium text-neutral-300">Nenhum jogo cadastrado</h3>
              <p className="text-sm text-neutral-500 mt-1 max-w-sm">Adicione jogos manualmente ou escaneie a Área de Trabalho para importar atalhos rapidamente.</p>
              <div className="mt-6 flex space-x-3">
                <button
                  onClick={handleOpenAdd}
                  className="px-4 py-2 text-xs bg-white text-black font-semibold rounded-md hover:bg-neutral-200 transition-colors"
                >
                  Adicionar Manualmente
                </button>
                <button
                  onClick={() => {
                    setActiveTab('shortcuts')
                    handleScanShortcuts()
                  }}
                  className="px-4 py-2 text-xs bg-neutral-900 text-white font-medium rounded-md border border-neutral-800 hover:bg-neutral-800 transition-colors"
                >
                  Escanear Atalhos
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 3xl:grid-cols-8 gap-6">
              {games.map((game, idx) => (
                <div 
                  key={game.uuid || idx}
                  onClick={() => handleOpenEdit(game)}
                  className="group relative flex flex-col bg-neutral-950 border border-neutral-900 rounded-lg overflow-hidden hover:border-neutral-700 transition-all duration-300 shadow-lg hover:shadow-2xl cursor-pointer"
                >
                  <div className="aspect-[2/3] w-full bg-neutral-900 relative overflow-hidden flex items-center justify-center">
                    {game.image_path ? (
                      <img 
                        src={game.image_path} 
                        alt={game.name}
                        className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500"
                        onError={(e) => {
                          e.target.style.display = 'none'
                        }}
                      />
                    ) : (
                      <div className="flex flex-col items-center text-neutral-600">
                        <Folder className="w-10 h-10 mb-2 stroke-1" />
                        <span className="text-[10px] uppercase tracking-widest font-semibold">Sem Capa</span>
                      </div>
                    )}

                    <div className="absolute top-2 left-2 flex flex-col space-y-1">
                      {game.elevated && (
                        <div className="flex items-center space-x-1 bg-black/80 backdrop-blur border border-neutral-800 text-white text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                          <Shield className="w-2.5 h-2.5 text-neutral-300" />
                          <span>Admin</span>
                        </div>
                      )}
                      {game.virtual_display && (
                        <div className="flex items-center space-x-1 bg-black/80 backdrop-blur border border-neutral-800 text-white text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                          <Monitor className="w-2.5 h-2.5 text-neutral-300" />
                          <span>Virtual</span>
                        </div>
                      )}
                    </div>

                    <div className="absolute top-2 right-2 flex flex-col space-y-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => moveGame(idx, -1, e)}
                        disabled={idx === 0}
                        className="p-1.5 bg-black/90 hover:bg-white hover:text-black text-neutral-400 rounded-md border border-neutral-800 transition-all disabled:opacity-30 disabled:hover:bg-black/90 disabled:hover:text-neutral-400"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => moveGame(idx, 1, e)}
                        disabled={idx === games.length - 1}
                        className="p-1.5 bg-black/90 hover:bg-white hover:text-black text-neutral-400 rounded-md border border-neutral-800 transition-all disabled:opacity-30 disabled:hover:bg-black/90 disabled:hover:text-neutral-400"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent opacity-60"></div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <h4 className="font-bold text-white text-sm group-hover:text-white tracking-tight transition-colors truncate">
                        {game.name}
                      </h4>
                      <p className="text-[10px] text-neutral-500 font-mono mt-1 overflow-hidden text-ellipsis whitespace-nowrap block" title={game.cmd}>
                        {game.cmd}
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-neutral-900 pt-3 mt-4">
                      <button
                        onClick={(e) => handleOpenEditFromCard(game, e)}
                        className="flex items-center space-x-1.5 text-xs text-neutral-400 hover:text-white transition-colors"
                      >
                        <Edit className="w-3 h-3" />
                        <span>Editar</span>
                      </button>
                      <button
                        onClick={(e) => handleDeleteFromCard(game, e)}
                        className="flex items-center space-x-1.5 text-xs text-neutral-500 hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Excluir</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {activeTab === 'shortcuts' && (
          <div className="bg-neutral-950 border border-neutral-900 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-neutral-900 flex items-center justify-between bg-neutral-900/20">
              <div>
                <h3 className="font-semibold text-white text-sm">Atalhos da Área de Trabalho</h3>
                <p className="text-xs text-neutral-400 mt-0.5">Escanear arquivos .lnk e .url nas pastas de Desktop (Usuário e Público)</p>
              </div>

              <button
                onClick={handleScanShortcuts}
                disabled={isScanning}
                className="flex items-center space-x-2 px-3 py-1.5 text-xs bg-white text-black font-semibold rounded-md hover:bg-neutral-200 transition-colors disabled:opacity-50"
              >
                {isScanning ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Escaneando...</span>
                  </>
                ) : (
                  <>
                    <RotateCw className="w-3 h-3" />
                    <span>Atualizar Varredura</span>
                  </>
                )}
              </button>
            </div>

            {shortcuts.length > 0 && (
              <div className="p-4 border-b border-neutral-900 bg-neutral-950/50">
                <input 
                  type="text" 
                  value={shortcutSearch}
                  onChange={(e) => setShortcutSearch(e.target.value)}
                  placeholder="Pesquisar atalhos por nome ou executável..."
                  className="w-full bg-neutral-900 border border-neutral-800 focus:border-neutral-600 focus:outline-none px-3.5 py-1.5 rounded-md text-xs text-white placeholder-neutral-600 transition-colors"
                />
              </div>
            )}

            {isScanning ? (
              <div className="flex flex-col items-center justify-center py-20">
                <Loader2 className="w-8 h-8 text-neutral-400 animate-spin" />
                <span className="text-xs text-neutral-400 mt-2">Varrendo diretórios de atalhos do Windows...</span>
              </div>
            ) : shortcuts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <ExternalLink className="w-10 h-10 text-neutral-800 mb-2" />
                <span className="text-xs text-neutral-500">Nenhum atalho detectado. Clique em "Atualizar Varredura".</span>
              </div>
            ) : (
              <div className="divide-y divide-neutral-900 max-h-[600px] overflow-y-auto">
                {shortcuts.filter(shortcut => 
                  shortcut.name.toLowerCase().includes(shortcutSearch.toLowerCase()) || 
                  shortcut.cmd.toLowerCase().includes(shortcutSearch.toLowerCase())
                ).map((shortcut, index) => (
                  <div 
                    key={index}
                    className="p-4 flex items-center justify-between hover:bg-neutral-900/30 transition-colors"
                  >
                    <div className="flex items-center space-x-3 flex-1 min-w-0 mr-4">
                      <div className="w-8 h-8 rounded bg-neutral-900 border border-neutral-855 flex items-center justify-center shrink-0 overflow-hidden relative">
                        {shortcut.type !== 'Steam/Link' ? (
                          <img 
                            src={`/api/icon?path=${encodeURIComponent(shortcut.cmd)}`} 
                            className="w-5 h-5 object-contain" 
                            onError={(e) => {
                              e.target.style.display = 'none';
                              e.target.nextSibling.style.display = 'flex';
                            }} 
                          />
                        ) : null}
                        <div 
                          className="flex items-center justify-center w-full h-full text-neutral-600"
                          style={{ display: shortcut.type === 'Steam/Link' ? 'flex' : 'none' }}
                        >
                          {shortcut.type === 'Steam/Link' ? <ExternalLink className="w-3.5 h-3.5" /> : <Folder className="w-3.5 h-3.5" />}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2">
                          <span className="font-semibold text-white text-sm truncate">{shortcut.name}</span>
                          <span className="text-[9px] bg-neutral-900 text-neutral-400 border border-neutral-855 px-1.5 py-0.5 rounded uppercase tracking-wider font-semibold">
                            {shortcut.type}
                          </span>
                          {isAlreadyAdded(shortcut.name, shortcut.cmd) && (
                            <span className="text-[10px] text-blue-400 font-semibold ml-1.5 animate-pulse">
                              Já adicionado
                            </span>
                          )}
                          {shortcut.elevated && (
                            <span className="text-[9px] bg-neutral-900 text-neutral-400 border border-neutral-855 px-1.5 py-0.5 rounded uppercase tracking-wider font-semibold flex items-center">
                              <Shield className="w-2.5 h-2.5 mr-0.5" />
                              Admin
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-neutral-500 font-mono mt-1 overflow-hidden text-ellipsis whitespace-nowrap" title={shortcut.cmd}>
                          {shortcut.cmd}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => handleOpenEditFromImport(shortcut)}
                      className="flex items-center space-x-1.5 px-3 py-1.5 bg-neutral-900 border border-neutral-800 text-xs text-white font-medium rounded-md hover:bg-neutral-850 hover:border-neutral-700 transition-colors shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Importar Jogo</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'launchers' && (
          <div className="bg-neutral-950 border border-neutral-900 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-neutral-900 flex items-center justify-between bg-neutral-900/20">
              <div>
                <h3 className="font-semibold text-white text-sm">Sincronizar Lançadores</h3>
                <p className="text-xs text-neutral-400 mt-0.5">Detectar instantaneamente jogos instalados via Steam, Epic Games, GOG e Ubisoft Connect</p>
              </div>

              <button
                onClick={handleScanLaunchers}
                disabled={isScanningLaunchers}
                className="flex items-center space-x-2 px-3 py-1.5 text-xs bg-white text-black font-semibold rounded-md hover:bg-neutral-200 transition-colors disabled:opacity-50"
              >
                {isScanningLaunchers ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Buscando...</span>
                  </>
                ) : (
                  <>
                    <RotateCw className="w-3 h-3" />
                    <span>Escanear Lançadores</span>
                  </>
                )}
              </button>
            </div>

            {launcherGames.length > 0 && (
              <div className="p-4 border-b border-neutral-900 bg-neutral-950/50">
                <input 
                  type="text" 
                  value={launcherSearch}
                  onChange={(e) => setLauncherSearch(e.target.value)}
                  placeholder="Pesquisar jogos detectados..."
                  className="w-full bg-neutral-900 border border-neutral-800 focus:border-neutral-600 focus:outline-none px-3.5 py-1.5 rounded-md text-xs text-white placeholder-neutral-600 transition-colors"
                />
              </div>
            )}

            {isScanningLaunchers ? (
              <div className="flex flex-col items-center justify-center py-20">
                <Loader2 className="w-8 h-8 text-neutral-400 animate-spin" />
                <span className="text-xs text-neutral-400 mt-2">Buscando manifests e registros dos lançadores...</span>
              </div>
            ) : launcherGames.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <Folder className="w-10 h-10 text-neutral-855 mb-2" />
                <span className="text-xs text-neutral-500">Nenhum jogo detectado. Clique em "Escanear Lançadores".</span>
              </div>
            ) : (
              <div className="divide-y divide-neutral-900 max-h-[600px] overflow-y-auto">
                {launcherGames.filter(game => 
                  game.name.toLowerCase().includes(launcherSearch.toLowerCase()) || 
                  game.cmd.toLowerCase().includes(launcherSearch.toLowerCase())
                ).map((game, index) => (
                  <div 
                    key={index}
                    className="p-4 flex items-center justify-between hover:bg-neutral-900/30 transition-colors"
                  >
                    <div className="flex items-center space-x-3 flex-1 min-w-0 mr-4">
                      <div className="w-8 h-8 rounded bg-neutral-900 border border-neutral-855 flex items-center justify-center shrink-0 overflow-hidden relative">
                        {(game.icon_path || !game.cmd.startsWith('cmd.exe')) ? (
                          <img 
                            src={`/api/icon?path=${encodeURIComponent(game.icon_path || game.cmd)}`} 
                            className="w-5 h-5 object-contain" 
                            onError={(e) => {
                              e.target.style.display = 'none';
                              e.target.nextSibling.style.display = 'flex';
                            }} 
                          />
                        ) : null}
                        <div 
                          className="flex items-center justify-center w-full h-full text-neutral-600"
                          style={{ display: (game.icon_path || !game.cmd.startsWith('cmd.exe')) ? 'none' : 'flex' }}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2">
                          <span className="font-semibold text-white text-sm truncate">{game.name}</span>
                          <span className="text-[9px] bg-neutral-900 text-neutral-400 border border-neutral-855 px-1.5 py-0.5 rounded uppercase tracking-wider font-semibold">
                            {game.source}
                          </span>
                          {isAlreadyAdded(game.name, game.cmd) && (
                            <span className="text-[10px] text-blue-400 font-semibold ml-1.5 animate-pulse">
                              Já adicionado
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-neutral-500 font-mono mt-1 overflow-hidden text-ellipsis whitespace-nowrap" title={game.cmd}>
                          {game.cmd}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => handleOpenEditFromImport(game)}
                      className="flex items-center space-x-1.5 px-3 py-1.5 bg-neutral-900 border border-neutral-800 text-xs text-white font-medium rounded-md hover:bg-neutral-850 hover:border-neutral-700 transition-colors shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Importar Jogo</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-neutral-950 border border-neutral-900 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-neutral-900 flex items-center justify-between bg-neutral-900/10">
              <h3 className="text-lg font-bold text-white tracking-tight">
                {editingGame ? `Editar: ${editingGame.name}` : 'Adicionar Novo Jogo'}
              </h3>
              <button 
                onClick={() => setShowModal(false)}
                className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-900 rounded-md transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 flex flex-col lg:flex-row gap-8">
              <div className="flex-1 space-y-6">
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1.5 flex items-center justify-between">
                      <span>Nome do Jogo</span>
                      {formName && games.some(g => g.name.toLowerCase() === formName.toLowerCase() && (!editingGame || editingGame.name.toLowerCase() !== formName.toLowerCase())) && (
                        <span className="text-[10px] text-blue-400 font-semibold animate-pulse">
                          (Este jogo já está na biblioteca)
                        </span>
                      )}
                    </label>
                    <input 
                      type="text" 
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      className="w-full bg-neutral-900 border border-neutral-850 focus:border-neutral-600 focus:outline-none px-3.5 py-2 rounded-md text-sm text-white placeholder-neutral-600 transition-colors"
                      placeholder="Ex: The Witcher 3"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
                      Comando de Inicialização + Flags
                    </label>
                    <input 
                      type="text" 
                      value={formCmd}
                      onChange={(e) => setFormCmd(e.target.value)}
                      className="w-full bg-neutral-900 border border-neutral-850 focus:border-neutral-600 focus:outline-none px-3.5 py-2 rounded-md text-sm text-white font-mono placeholder-neutral-600 transition-colors"
                      placeholder='Ex: "C:\Jogos\TW3.exe" -dx12'
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
                      Caminho da Imagem (Local ou URL)
                    </label>
                    <input 
                      type="text" 
                      value={formImage}
                      onChange={(e) => setFormImage(e.target.value)}
                      className="w-full bg-neutral-900 border border-neutral-850 focus:border-neutral-600 focus:outline-none px-3.5 py-2 rounded-md text-sm text-white font-mono placeholder-neutral-600 transition-colors"
                      placeholder="Deixe em branco para nenhuma ou busque uma capa"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-2">
                    <label className="flex items-center space-x-3 p-3 bg-neutral-900/40 border border-neutral-900 rounded-lg hover:bg-neutral-900/60 cursor-pointer select-none transition-all">
                      <input 
                        type="checkbox" 
                        checked={formElevated}
                        onChange={(e) => setFormElevated(e.target.checked)}
                        className="rounded border-neutral-850 bg-neutral-900 text-white focus:ring-0 focus:ring-offset-0 w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <span className="text-xs font-semibold text-white block">Privilégios Elevados</span>
                        <span className="text-[10px] text-neutral-500">Executar como Admin</span>
                      </div>
                    </label>

                    <label className="flex items-center space-x-3 p-3 bg-neutral-900/40 border border-neutral-900 rounded-lg hover:bg-neutral-900/60 cursor-pointer select-none transition-all">
                      <input 
                        type="checkbox" 
                        checked={formVirtual}
                        onChange={(e) => setFormVirtual(e.target.checked)}
                        className="rounded border-neutral-850 bg-neutral-900 text-white focus:ring-0 focus:ring-offset-0 w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <span className="text-xs font-semibold text-white block">Tela Virtual</span>
                        <span className="text-[10px] text-neutral-500">Ativar tela secundária virtual</span>
                      </div>
                    </label>
                  </div>

                  <div className="pt-4 border-t border-neutral-900">
                    <button
                      type="button"
                      onClick={() => setShowExtendedSettings(!showExtendedSettings)}
                      className="flex items-center justify-between w-full py-2 text-xs font-semibold uppercase tracking-wider text-neutral-400 hover:text-white transition-colors focus:outline-none"
                    >
                      <span>Configurações Estendidas (JSON)</span>
                      {showExtendedSettings ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    {showExtendedSettings && (
                      <div className="mt-4 space-y-4 max-h-[300px] overflow-y-auto pr-1 animate-in fade-in duration-200">
                        <div>
                          <label className="block text-[11px] font-semibold text-neutral-300">Timeout de Saída (segundos)</label>
                          <input
                            type="number"
                            value={formExitTimeout}
                            onChange={(e) => setFormExitTimeout(e.target.value)}
                            className="w-full bg-neutral-900 border border-neutral-850 focus:border-neutral-600 focus:outline-none px-3 py-1.5 rounded-md text-xs text-white mt-1"
                          />
                          <span className="text-[10px] text-neutral-500 block mt-0.5">Tempo máximo de tolerância para encerramento completo (Padrão: 5).</span>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-neutral-300">Fator de Escala (%)</label>
                          <input
                            type="number"
                            value={formScaleFactor}
                            onChange={(e) => setFormScaleFactor(e.target.value)}
                            className="w-full bg-neutral-900 border border-neutral-850 focus:border-neutral-600 focus:outline-none px-3 py-1.5 rounded-md text-xs text-white mt-1"
                          />
                          <span className="text-[10px] text-neutral-500 block mt-0.5">Porcentagem de fator de escala para a tela virtual (Padrão: 100).</span>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-neutral-300">Tipo de Gamepad Virtual</label>
                          <input
                            type="text"
                            value={formGamepad}
                            onChange={(e) => setFormGamepad(e.target.value)}
                            className="w-full bg-neutral-900 border border-neutral-850 focus:border-neutral-600 focus:outline-none px-3 py-1.5 rounded-md text-xs text-white mt-1"
                            placeholder="Ex: x360"
                          />
                          <span className="text-[10px] text-neutral-500 block mt-0.5">Emulação de controle de videogame para o cliente conectado.</span>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-neutral-300">Redirecionamento de Logs de Saída</label>
                          <input
                            type="text"
                            value={formOutput}
                            onChange={(e) => setFormOutput(e.target.value)}
                            className="w-full bg-neutral-900 border border-neutral-850 focus:border-neutral-600 focus:outline-none px-3 py-1.5 rounded-md text-xs text-white mt-1"
                            placeholder="Caminho do arquivo .txt"
                          />
                          <span className="text-[10px] text-neutral-500 block mt-0.5">Arquivo opcional para gravar logs de saída e erros do processo.</span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                          <label className="flex items-start space-x-2.5 p-2 bg-neutral-905 border border-neutral-900 rounded cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={formAllowClientCmd}
                              onChange={(e) => setFormAllowClientCmd(e.target.checked)}
                              className="rounded border-neutral-850 bg-neutral-900 text-white focus:ring-0 focus:ring-offset-0 w-3.5 h-3.5 mt-0.5 cursor-pointer"
                            />
                            <div>
                              <span className="text-[11px] font-semibold text-neutral-300 block">Comandos do Cliente</span>
                              <span className="text-[10px] text-neutral-500">Permite que o cliente execute comandos.</span>
                            </div>
                          </label>

                          <label className="flex items-start space-x-2.5 p-2 bg-neutral-905 border border-neutral-900 rounded cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={formAutoDetach}
                              onChange={(e) => setFormAutoDetach(e.target.checked)}
                              className="rounded border-neutral-850 bg-neutral-900 text-white focus:ring-0 focus:ring-offset-0 w-3.5 h-3.5 mt-0.5 cursor-pointer"
                            />
                            <div>
                              <span className="text-[11px] font-semibold text-neutral-300 block">Desconexão Automática</span>
                              <span className="text-[10px] text-neutral-500">Desconecta o stream quando o jogo fecha.</span>
                            </div>
                          </label>

                          <label className="flex items-start space-x-2.5 p-2 bg-neutral-905 border border-neutral-900 rounded cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={formExcludePrep}
                              onChange={(e) => setFormExcludePrep(e.target.checked)}
                              className="rounded border-neutral-855 bg-neutral-900 text-white focus:ring-0 focus:ring-offset-0 w-3.5 h-3.5 mt-0.5 cursor-pointer"
                            />
                            <div>
                              <span className="text-[11px] font-semibold text-neutral-300 block">Ignorar Prep. Global</span>
                              <span className="text-[10px] text-neutral-500">Ignora comandos globais de preparação.</span>
                            </div>
                          </label>

                          <label className="flex items-start space-x-2.5 p-2 bg-neutral-905 border border-neutral-900 rounded cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={formExcludeState}
                              onChange={(e) => setFormExcludeState(e.target.checked)}
                              className="rounded border-neutral-855 bg-neutral-900 text-white focus:ring-0 focus:ring-offset-0 w-3.5 h-3.5 mt-0.5 cursor-pointer"
                            />
                            <div>
                              <span className="text-[11px] font-semibold text-neutral-300 block">Ignorar Estado Global</span>
                              <span className="text-[10px] text-neutral-500">Ignora comandos globais de estado.</span>
                            </div>
                          </label>

                          <label className="flex items-start space-x-2.5 p-2 bg-neutral-905 border border-neutral-900 rounded cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={formPerClient}
                              onChange={(e) => setFormPerClient(e.target.checked)}
                              className="rounded border-neutral-855 bg-neutral-900 text-white focus:ring-0 focus:ring-offset-0 w-3.5 h-3.5 mt-0.5 cursor-pointer"
                            />
                            <div>
                              <span className="text-[11px] font-semibold text-neutral-300 block">Identidade por Cliente</span>
                              <span className="text-[10px] text-neutral-500">Mantém instâncias únicas por dispositivo.</span>
                            </div>
                          </label>

                          <label className="flex items-start space-x-2.5 p-2 bg-neutral-905 border border-neutral-900 rounded cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={formTerminateOnPause}
                              onChange={(e) => setFormTerminateOnPause(e.target.checked)}
                              className="rounded border-neutral-855 bg-neutral-900 text-white focus:ring-0 focus:ring-offset-0 w-3.5 h-3.5 mt-0.5 cursor-pointer"
                            />
                            <div>
                              <span className="text-[11px] font-semibold text-neutral-300 block">Encerrar no Pause</span>
                              <span className="text-[10px] text-neutral-500">Fecha o jogo se a transmissão pausar.</span>
                            </div>
                          </label>

                          <label className="flex items-start space-x-2.5 p-2 bg-neutral-905 border border-neutral-900 rounded cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={formUseAppIdentity}
                              onChange={(e) => setFormUseAppIdentity(e.target.checked)}
                              className="rounded border-neutral-855 bg-neutral-900 text-white focus:ring-0 focus:ring-offset-0 w-3.5 h-3.5 mt-0.5 cursor-pointer"
                            />
                            <div>
                              <span className="text-[11px] font-semibold text-neutral-300 block">Identidade Própria</span>
                              <span className="text-[10px] text-neutral-500">Usa o identificador direto do jogo no Sunshine.</span>
                            </div>
                          </label>

                          <label className="flex items-start space-x-2.5 p-2 bg-neutral-905 border border-neutral-900 rounded cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={formWaitAll}
                              onChange={(e) => setFormWaitAll(e.target.checked)}
                              className="rounded border-neutral-855 bg-neutral-900 text-white focus:ring-0 focus:ring-offset-0 w-3.5 h-3.5 mt-0.5 cursor-pointer"
                            />
                            <div>
                              <span className="text-[11px] font-semibold text-neutral-300 block">Aguardar Subprocessos</span>
                              <span className="text-[10px] text-neutral-500">Aguarda todos os processos fecharem ao encerrar.</span>
                            </div>
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                </form>
              </div>

              <div className="w-full lg:w-96 border-t lg:border-t-0 lg:border-l border-neutral-900 pt-6 lg:pt-0 lg:pl-8 flex flex-col min-h-0">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">Prévia da Capa</span>
                  {formImage && (
                    <button
                      onClick={() => setFormImage('')}
                      className="text-[10px] text-neutral-500 hover:text-red-400 transition-colors focus:outline-none"
                    >
                      Remover Capa
                    </button>
                  )}
                </div>

                <div className="aspect-[2/3] w-48 bg-neutral-900 rounded-lg overflow-hidden border border-neutral-800 mx-auto mb-6 flex items-center justify-center shrink-0">
                  {formImage ? (
                    <img src={formImage} alt="Prévia" className="object-cover w-full h-full" />
                  ) : (
                    <div className="flex flex-col items-center text-neutral-700">
                      <Folder className="w-10 h-10 mb-2 stroke-1" />
                      <span className="text-[10px] uppercase font-bold tracking-wider">Sem Capa</span>
                    </div>
                  )}
                </div>

                <div className="border-t border-neutral-900 pt-4 flex-1 flex flex-col min-h-0">
                  <span className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-3 block">Buscar Capas Online</span>
                  <div className="flex space-x-2 mb-4">
                    <input 
                      type="text" 
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Pesquisar capa..."
                      className="flex-1 bg-neutral-900 border border-neutral-800 focus:border-neutral-600 focus:outline-none px-3 py-1.5 rounded-md text-xs text-white transition-colors"
                    />
                    <button
                      onClick={() => handleSearchCovers(null)}
                      disabled={isSearchingCovers}
                      className="px-3 py-1.5 bg-white text-black text-xs font-semibold rounded-md hover:bg-neutral-200 transition-colors disabled:opacity-50 shrink-0"
                    >
                      {isSearchingCovers ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Buscar'}
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto min-h-[150px] space-y-4 pr-1">
                    {isSearchingCovers && (
                      <div className="flex flex-col items-center justify-center h-28">
                        <Loader2 className="w-5 h-5 text-neutral-400 animate-spin" />
                        <span className="text-[10px] text-neutral-500 mt-2">Buscando artes verticais...</span>
                      </div>
                    )}

                    {!isSearchingCovers && searchResults.steam.length === 0 && searchResults.steamgriddb.length === 0 && searchQuery && (
                      <div className="text-center py-6">
                        <span className="text-[11px] text-neutral-500">Nenhum resultado encontrado. Tente pesquisar outro nome.</span>
                      </div>
                    )}

                    {searchResults.steam.length > 0 && (
                      <div>
                        <div className="flex items-center space-x-1.5 text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-2">
                          <Check className="w-3 h-3 text-neutral-400" />
                          <span>Steam (Oficial)</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {searchResults.steam.map((cover, idx) => (
                            <button
                              key={idx}
                              onClick={() => handleDownloadCover(cover.url)}
                              disabled={isDownloadingCover}
                              className="aspect-[2/3] w-full rounded border border-neutral-800 hover:border-neutral-400 overflow-hidden relative group transition-colors focus:outline-none disabled:opacity-50"
                            >
                              <img src={cover.url} alt={cover.name} className="object-cover w-full h-full" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {searchResults.steamgriddb.length > 0 && (
                      <div className="pt-2">
                        <div className="flex items-center space-x-1.5 text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-2">
                          <Sparkles className="w-3 h-3 text-neutral-400" />
                          <span>SteamGridDB (Comunidade)</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {searchResults.steamgriddb.map((cover, idx) => (
                            <button
                              key={idx}
                              onClick={() => handleDownloadCover(cover.url)}
                              disabled={isDownloadingCover}
                              className="aspect-[2/3] w-full rounded border border-neutral-800 hover:border-neutral-400 overflow-hidden relative group transition-colors focus:outline-none disabled:opacity-50"
                              title={`${cover.name} por ${cover.author}`}
                            >
                              <img src={cover.url} alt={cover.name} className="object-cover w-full h-full" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-neutral-900 bg-neutral-900/10 flex items-center justify-end space-x-3 shrink-0">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-xs font-semibold border border-neutral-850 hover:bg-neutral-900 hover:text-white rounded-md transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleSubmit}
                className="px-4 py-2 text-xs bg-white text-black font-semibold rounded-md hover:bg-neutral-200 transition-colors"
              >
                Salvar Jogo
              </button>
            </div>
          </div>
        </div>
      )}

      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-neutral-950 border border-neutral-900 rounded-xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-neutral-900 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">Painel de Configurações</h3>
              <button 
                onClick={() => setShowSettings(false)}
                className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-900 rounded-md transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto flex-1">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Chave API do SteamGridDB
                </label>
                <input 
                  type="password" 
                  value={sgdbKey}
                  onChange={(e) => setSgdbKey(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-800 focus:border-neutral-600 focus:outline-none px-3.5 py-2 rounded-md text-sm text-white placeholder-neutral-600 transition-colors"
                  placeholder="Cole sua API Key do SteamGridDB"
                />
                <p className="text-[10px] text-neutral-500 mt-2 leading-relaxed">
                  Para buscar capas customizadas na comunidade, gere sua chave gratuita em:{' '}
                  <a 
                    href="https://www.steamgriddb.com/profile/preferences/api" 
                    target="_blank" 
                    rel="noreferrer"
                    className="text-neutral-300 hover:text-white underline inline-flex items-center"
                  >
                    steamgriddb.com
                    <ExternalLink className="w-2.5 h-2.5 ml-0.5" />
                  </a>
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Diretório de Configuração do {currentServiceName} (apps.json)
                </label>
                <input 
                  type="text" 
                  value={apolloDir}
                  onChange={(e) => setApolloDir(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-800 focus:border-neutral-600 focus:outline-none px-3.5 py-2 rounded-md text-sm text-white placeholder-neutral-600 transition-colors"
                  placeholder={`C:\\Program Files\\${currentServiceName}\\config`}
                />
                <p className="text-[10px] text-neutral-500 mt-2 leading-relaxed">
                  Diretório onde o {currentServiceName} armazena o apps.json e a pasta de capas.
                </p>
              </div>

              <div className="border-t border-neutral-900 pt-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-300">Backup de Configurações</h4>
                    <p className="text-[10px] text-neutral-500 mt-0.5">Gerar ou restaurar backups do arquivo apps.json do {currentServiceName}</p>
                  </div>
                  <button
                    onClick={handleCreateBackup}
                    disabled={isBackingUp}
                    className="flex items-center space-x-1.5 px-3 py-1.5 bg-neutral-900 border border-neutral-800 hover:border-neutral-700 text-xs font-semibold rounded-md text-white transition-colors disabled:opacity-50"
                  >
                    {isBackingUp ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Folder className="w-3.5 h-3.5" />}
                    <span>Criar Backup</span>
                  </button>
                </div>

                <div className="bg-neutral-955 border border-neutral-900 rounded-lg overflow-hidden max-h-48 overflow-y-auto divide-y divide-neutral-900">
                  {backups.length === 0 ? (
                    <div className="py-8 text-center text-xs text-neutral-600">
                      Nenhum backup encontrado.
                    </div>
                  ) : (
                    backups.map((bk, index) => (
                      <div key={index} className="p-3 flex items-center justify-between hover:bg-neutral-900/10 transition-colors">
                        <div>
                          <span className="text-xs text-neutral-300 block font-mono leading-none">{bk.filename}</span>
                          <span className="text-[10px] text-neutral-500 mt-1 block">Criado em: {bk.date}</span>
                        </div>
                        <button
                          onClick={() => handleRestoreBackup(bk.filename)}
                          disabled={isRestoring}
                          className="px-2 py-1 bg-white hover:bg-neutral-200 text-black text-[10px] font-bold rounded transition-colors disabled:opacity-50"
                        >
                          Restaurar
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-neutral-900 bg-neutral-900/10 flex items-center justify-end space-x-3 shrink-0">
              <button
                onClick={() => setShowSettings(false)}
                className="px-4 py-2 text-xs font-semibold border border-neutral-850 hover:bg-neutral-900 hover:text-white rounded-md transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={saveSettings}
                className="px-4 py-2 text-xs bg-white text-black font-semibold rounded-md hover:bg-neutral-200 transition-colors"
              >
                Salvar Configurações
              </button>
            </div>
          </div>
        </div>
      )}

      {duplicateData && (
        <div className="fixed inset-0 z-55 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <div className="bg-neutral-950 border border-neutral-900 rounded-xl w-full max-w-md p-6 shadow-2xl flex flex-col space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div>
              <h4 className="text-sm font-bold text-white uppercase tracking-wider">Jogo Já Adicionado</h4>
              <p className="text-xs text-neutral-400 mt-2 leading-relaxed">
                O jogo <strong className="text-white">"{duplicateData.itemData.name}"</strong> já está presente na sua biblioteca do Moonlight Organizer.
              </p>
            </div>

            <div className="flex flex-col space-y-2.5">
              <button
                onClick={() => handleResolveDuplicate('overwrite')}
                className="w-full py-2.5 bg-white text-black text-xs font-semibold rounded-md hover:bg-neutral-200 transition-colors"
              >
                Substituir Configurações Existentes
              </button>
              <button
                onClick={() => handleResolveDuplicate('new')}
                className="w-full py-2.5 bg-neutral-900 border border-neutral-800 text-xs text-white font-semibold rounded-md hover:bg-neutral-850 hover:border-neutral-700 transition-colors"
              >
                Adicionar como Nova Entrada
              </button>
              <button
                onClick={() => setDuplicateData(null)}
                className="w-full py-2 text-xs font-semibold text-neutral-500 hover:text-neutral-300 transition-colors"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {showInitialSetup && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <div className="bg-neutral-950 border border-neutral-850 rounded-xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-5 border-b border-neutral-900 bg-neutral-900/30">
              <div className="flex items-center space-x-2">
                <Sparkles className="w-5 h-5 text-white" />
                <h3 className="text-base font-bold text-white uppercase tracking-wider">Configuração Inicial</h3>
              </div>
              <p className="text-xs text-neutral-400 mt-1">
                Configure os dados essenciais para o funcionamento do Moonlight Organizer.
              </p>
            </div>

            <form onSubmit={handleCompleteSetup} className="p-6 space-y-5">
              <div className="bg-neutral-900/40 border border-neutral-850 rounded-lg p-4 space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400 block mb-1">
                  Links Úteis do Projeto
                </span>
                <div className="flex flex-col space-y-1.5 text-xs text-neutral-300">
                  <a 
                    href="https://github.com/ClassicOldSong/Apollo" 
                    target="_blank" 
                    rel="noreferrer" 
                    className="hover:text-white underline inline-flex items-center"
                  >
                    Projeto Apollo (GitHub)
                    <ExternalLink className="w-3 h-3 ml-1" />
                  </a>
                  <a 
                    href="https://github.com/lizardbyte/sunshine" 
                    target="_blank" 
                    rel="noreferrer" 
                    className="hover:text-white underline inline-flex items-center"
                  >
                    Projeto Sunshine (GitHub)
                    <ExternalLink className="w-3 h-3 ml-1" />
                  </a>
                  <a
                    href="https://github.com/moonlight-stream"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-white underline inline-flex items-center"
                  >
                    Moonlight Stream (GitHub)
                    <ExternalLink className="w-3 h-3 ml-1" />
                  </a>
                  <a 
                    href="https://www.steamgriddb.com/profile/preferences/api" 
                    target="_blank" 
                    rel="noreferrer" 
                    className="hover:text-white underline inline-flex items-center"
                  >
                    Chave API do SteamGridDB
                    <ExternalLink className="w-3 h-3 ml-1" />
                  </a>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Diretório do Apollo / Sunshine (Obrigatório) <span className="text-red-500">*</span>
                </label>
                <input 
                  type="text" 
                  value={setupApolloDir}
                  onChange={(e) => setSetupApolloDir(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-800 focus:border-neutral-600 focus:outline-none px-3.5 py-2.5 rounded-md text-sm text-white placeholder-neutral-600 transition-colors"
                  placeholder="C:\Program Files\Apollo\config"
                  required
                />
                <p className="text-[11px] text-neutral-500 mt-1.5 leading-relaxed">
                  Geralmente é <code className="text-neutral-300">C:\Program Files\Apollo\config</code> para o Apollo ou  <code className="text-neutral-300">C:\Program Files\Sunshine\config</code> para o Sunshine.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Chave API do SteamGridDB (Opcional)
                </label>
                <input 
                  type="password" 
                  value={setupSgdbKey}
                  onChange={(e) => setSetupSgdbKey(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-800 focus:border-neutral-600 focus:outline-none px-3.5 py-2.5 rounded-md text-sm text-white placeholder-neutral-600 transition-colors"
                  placeholder="Cole sua API Key (opcional)"
                />
                <p className="text-[11px] text-neutral-500 mt-1.5 leading-relaxed">
                  Utilizada para baixar artes e capas personalizadas para os seus jogos.
                </p>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="w-full py-2.5 bg-white text-black text-xs font-bold rounded-md hover:bg-neutral-200 transition-colors uppercase tracking-wider"
                >
                  Concluir Configuração
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
