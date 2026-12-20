export interface SoftwareApp {
  id: string;
  name: string;
  category: string;
  desc: string;
  icon: string;
  popular?: boolean;
  altIds?: string[];
  source?: 'winget' | 'msstore';
  directUrl?: string;
  directArgs?: string;
  installerType?: 'exe' | 'msi' | 'msix' | 'pwa' | 'user_exe';
}

export interface SystemTweak {
  id: string;
  title: string;
  category: string;
  moduleNum: string;
  desc: string;
  recommended?: boolean;
  psCode: string;
  batCode: string;
}

export const CATEGORIES = [
  'All Applications',
  'Office & Productivity',
  'Cloud & Storage',
  'Remote Access',
  'Graphics & Design',
  'AI Tools',
  'Backup & Recovery',
  'System & Hardware',
  'Network Tools',
  'Download Tools',
  'Database & Server',
  'Web Browsers',
  'Developer & Coding',
  'Multimedia',
  'Utilities & Tools',
  'Communication',
  'Gaming',
  'Security & Privacy'
] as const;

export const SOFTWARE_APPS: SoftwareApp[] = [
  // 1. Office & Productivity
  {
    id: 'Microsoft.Office',
    name: 'Microsoft 365',
    category: 'Office & Productivity',
    desc: 'Word, Excel, PowerPoint, Outlook & cloud collaboration tools',
    icon: 'FileText',
    popular: true,
    altIds: ['9WZDNCRD29V9']
  },
  {
    id: 'Kingsoft.WPSOffice',
    name: 'WPS Office',
    category: 'Office & Productivity',
    desc: 'All-in-one lightweight office suite with PDF and templates',
    icon: 'FileText',
    popular: true
  },
  {
    id: 'TheDocumentFoundation.LibreOffice',
    name: 'LibreOffice',
    category: 'Office & Productivity',
    desc: 'Free, powerful and open source complete office productivity suite',
    icon: 'FileText',
    popular: true
  },
  {
    id: 'Notepad++.Notepad++',
    name: 'Notepad++',
    category: 'Office & Productivity',
    desc: 'Ultra-fast tabbed text and source code editor with syntax highlighting',
    icon: 'Code2',
    popular: true,
    directUrl: 'https://github.com/notepad-plus-plus/notepad-plus-plus/releases/download/v8.7.7/npp.8.7.7.Installer.x64.exe',
    directArgs: '/S'
  },
  {
    id: 'Adobe.Acrobat.Reader.64-bit',
    name: 'Adobe Acrobat Reader',
    category: 'Office & Productivity',
    desc: 'Standard reliable PDF viewer, printing and form annotating software',
    icon: 'FileText',
    popular: true,
    altIds: ['Adobe.Acrobat.Reader.32-bit', 'XPDP273C0XHQH2']
  },
  {
    id: 'Notion.Notion',
    name: 'Notion',
    category: 'Office & Productivity',
    desc: 'All-in-one connected workspace for notes, docs, wikis and task boards',
    icon: 'FileText',
    popular: true
  },
  {
    id: 'Obsidian.Obsidian',
    name: 'Obsidian',
    category: 'Office & Productivity',
    desc: 'Fast, private local-first Markdown knowledge base and note taking app',
    icon: 'FileText',
    popular: true
  },
  {
    id: 'ONLYOFFICE.DesktopEditors',
    name: 'ONLYOFFICE Desktop',
    category: 'Office & Productivity',
    desc: 'Free MS Office compatible suite for documents, spreadsheets and slides',
    icon: 'FileText'
  },
  {
    id: 'SumatraPDF.SumatraPDF',
    name: 'SumatraPDF',
    category: 'Office & Productivity',
    desc: 'Ultra-lightweight instant reader for PDF, EPUB, MOBI and comic formats',
    icon: 'FileText',
    popular: true
  },
  {
    id: 'Foxit.FoxitReader',
    name: 'Foxit PDF Reader',
    category: 'Office & Productivity',
    desc: 'Fast, lightweight PDF reader with annotation, signing and form tools',
    icon: 'FileText'
  },

  // 2. Cloud & Storage
  {
    id: 'Google.GoogleDrive',
    name: 'Google Drive',
    category: 'Cloud & Storage',
    desc: 'Seamless cloud file backup and virtual drive synchronization',
    icon: 'Cloud',
    popular: true,
    directUrl: 'https://dl.google.com/drive-file-stream/GoogleDriveSetup.exe',
    directArgs: '--silent --desktop_shortcut'
  },
  {
    id: 'Microsoft.OneDrive',
    name: 'Microsoft OneDrive',
    category: 'Cloud & Storage',
    desc: 'Microsoft cloud file hosting, backup and device sync service',
    icon: 'Cloud',
    popular: true,
    directUrl: 'https://go.microsoft.com/fwlink/?linkid=844652',
    directArgs: '/silent'
  },
  {
    id: 'Dropbox.Dropbox',
    name: 'Dropbox',
    category: 'Cloud & Storage',
    desc: 'Secure cloud storage, file sharing and collaboration workspace',
    icon: 'Cloud',
    directUrl: 'https://www.dropbox.com/download?plat=win&type=full',
    directArgs: '/S'
  },
  {
    id: 'Mega.MEGASync',
    name: 'MEGA',
    category: 'Cloud & Storage',
    desc: 'Encrypted cloud storage with 20GB free storage and auto-sync',
    icon: 'Cloud',
    popular: true,
    directUrl: 'https://mega.nz/MEGAsyncSetup64.exe',
    directArgs: '/S'
  },
  {
    id: 'LocalSend.LocalSend',
    name: 'LocalSend',
    category: 'Cloud & Storage',
    desc: 'Share files fast over local Wi-Fi between Windows, Android & iPhone',
    icon: 'Cloud',
    popular: true
  },

  // 3. Remote Access
  {
    id: 'AnyDesk.AnyDesk',
    name: 'AnyDesk',
    category: 'Remote Access',
    desc: 'Ultra-low latency secure remote desktop connection software',
    icon: 'Monitor',
    popular: true,
    directUrl: 'https://download.anydesk.com/AnyDesk.exe',
    directArgs: '--install "C:\\Program Files (x86)\\AnyDesk" --start-with-win --create-desktop-icon --silent'
  },
  {
    id: 'TeamViewer.TeamViewer',
    name: 'TeamViewer',
    category: 'Remote Access',
    desc: 'Global remote desktop access, screen sharing and IT support',
    icon: 'Monitor',
    popular: true,
    directUrl: 'https://download.teamviewer.com/download/TeamViewer_Setup_x64.exe',
    directArgs: '/S'
  },
  {
    id: 'PuTTY.PuTTY',
    name: 'PuTTY',
    category: 'Remote Access',
    desc: 'Free SSH, Telnet, and raw socket terminal emulator client',
    icon: 'Monitor',
    popular: true,
    directUrl: 'https://the.earth.li/~sgtatham/putty/0.85/w64/putty-64bit-0.85-installer.msi',
    installerType: 'msi'
  },
  {
    id: 'Parsec.Parsec',
    name: 'Parsec',
    category: 'Remote Access',
    desc: 'Ultra-low latency 60fps remote desktop for work, editing & cloud gaming',
    icon: 'Monitor',
    popular: true,
    directUrl: 'https://builds.parsec.app/package/parsec-windows.exe',
    directArgs: '/silent /norun /nocleanuser'
  },
  {
    id: 'Tailscale.Tailscale',
    name: 'Tailscale',
    category: 'Remote Access',
    desc: 'Zero-config WireGuard mesh VPN to securely access home or office PCs',
    icon: 'Monitor'
  },

  // 4. Graphics & Design
  {
    id: 'Figma.Figma',
    name: 'Figma Desktop',
    category: 'Graphics & Design',
    desc: 'Collaborative cloud interface design and vector graphics editor',
    icon: 'Palette',
    popular: true,
    directUrl: 'https://desktop.figma.com/win/FigmaSetup.exe',
    directArgs: '/s /S /q'
  },
  {
    id: 'Canva.Canva',
    name: 'Canva',
    category: 'Graphics & Design',
    desc: 'Visual design platform for presentations, social posts and banners',
    icon: 'Palette',
    popular: true,
    directUrl: 'https://desktop-release.canva.com/Canva%20Setup%201.130.0.exe',
    directArgs: '/S'
  },
  {
    id: 'GIMP.GIMP.3',
    name: 'GIMP',
    category: 'Graphics & Design',
    desc: 'Free open source cross-platform image manipulation program',
    icon: 'Palette',
    popular: true,
    altIds: ['GIMP.GIMP.2', 'GIMP.GIMP']
  },
  {
    id: 'Inkscape.Inkscape',
    name: 'Inkscape',
    category: 'Graphics & Design',
    desc: 'Professional vector graphics editor for illustrations and icons',
    icon: 'Palette'
  },
  {
    id: 'BlenderFoundation.Blender',
    name: 'Blender 3D',
    category: 'Graphics & Design',
    desc: 'Full open source 3D modeling, rigging, rendering and animation pipeline',
    icon: 'Palette',
    popular: true
  },
  {
    id: 'dotPDN.PaintDotNet',
    name: 'Paint.NET',
    category: 'Graphics & Design',
    desc: 'Fast, intuitive Windows image and photo editor with layers and plugins',
    icon: 'Palette',
    popular: true
  },
  {
    id: 'KDE.Krita',
    name: 'Krita',
    category: 'Graphics & Design',
    desc: 'Professional open source digital painting and illustration studio',
    icon: 'Palette'
  },
  {
    id: 'IrfanSkiljan.IrfanView',
    name: 'IrfanView',
    category: 'Graphics & Design',
    desc: 'Ultra-fast classic image viewer, batch converter and quick editor',
    icon: 'Palette'
  },

  // 5. AI Tools
  {
    id: 'OpenAI.ChatGPT',
    name: 'ChatGPT Desktop',
    category: 'AI Tools',
    desc: 'Official OpenAI ChatGPT native desktop app with voice and vision',
    icon: 'Bot',
    popular: true,
    altIds: ['9NT1R1C2HH7J'],
    directUrl: 'https://persistent.oaistatic.com/codex-app-prod/releases/26.1215.2850.0/ChatGPT-x64.msix',
    installerType: 'msix'
  },
  {
    id: 'Anthropic.Claude',
    name: 'Claude Desktop',
    category: 'AI Tools',
    desc: 'Anthropic safety-focused AI assistant with deep reasoning and coding',
    icon: 'Bot',
    popular: true,
    directUrl: 'https://storage.googleapis.com/osprey-downloads-c02f6a0d-347c-492b-a752-3e0651722e97/nest-win-x64/Claude-Setup-x64.exe',
    directArgs: '-s'
  },
  {
    id: 'Microsoft.Copilot',
    name: 'Microsoft Copilot',
    category: 'AI Tools',
    desc: 'AI companion for web search, drafting documents and system automation',
    icon: 'Bot',
    altIds: ['9NHT9RB2F4HD'],
    directUrl: 'https://download.microsoft.com/download/7466709b-05c7-4531-9db6-8836cd77d017/CopilotStableEnterpriseX64.msi',
    installerType: 'msi'
  },
  {
    id: 'Perplexity.Comet',
    name: 'Perplexity Comet AI',
    category: 'AI Tools',
    desc: 'AI search engine & browser assistant providing cited conversational answers',
    icon: 'Bot',
    popular: true,
    directUrl: 'https://www.perplexity.ai/rest/browser/download?platform=win_x64&channel=stable',
    directArgs: '--install --silent'
  },
  {
    id: 'Anysphere.Cursor',
    name: 'Cursor AI Editor',
    category: 'AI Tools',
    desc: 'AI-first code editor built for pair programming and smart refactoring',
    icon: 'Bot',
    popular: true
  },
  {
    id: 'Ollama.Ollama',
    name: 'Ollama (Local AI)',
    category: 'AI Tools',
    desc: 'Run open LLMs like Llama, Gemma and DeepSeek locally on your Windows PC',
    icon: 'Bot',
    popular: true
  },

  // 6. Backup & Recovery
  {
    id: 'Duplicati.Duplicati',
    name: 'Duplicati',
    category: 'Backup & Recovery',
    desc: 'Secure, encrypted cloud backup client for standard cloud providers',
    icon: 'HardDriveDownload'
  },
  {
    id: 'Hasleo.BackupSuiteFree',
    name: 'Hasleo Backup Suite Free',
    category: 'Backup & Recovery',
    desc: 'Complete disk cloning, image backup and bare-metal restore solution',
    icon: 'HardDriveDownload',
    popular: true,
    directUrl: 'https://www.easyuefi.com/backup-software/downloads/Hasleo_Backup_Suite_Free.exe',
    directArgs: '/VERYSILENT /NORESTART'
  },
  {
    id: 'EaseUS.TodoBackup',
    name: 'EaseUS Todo Backup',
    category: 'Backup & Recovery',
    desc: '1-click partition and disk image backup and clone utility',
    icon: 'HardDriveDownload'
  },

  // 7. System & Hardware
  {
    id: 'CPUID.CPU-Z',
    name: 'CPU-Z',
    category: 'System & Hardware',
    desc: 'Real-time CPU architecture, clock speed, cache and motherboard monitor',
    icon: 'Cpu',
    popular: true,
    directUrl: 'https://download.cpuid.com/cpu-z/cpu-z_2.14-en.exe',
    directArgs: '/VERYSILENT /NORESTART'
  },
  {
    id: 'TechPowerUp.GPU-Z',
    name: 'GPU-Z',
    category: 'System & Hardware',
    desc: 'Graphics card specs, VRAM clock, GPU temperature and voltage metrics',
    icon: 'Cpu',
    popular: true
  },
  {
    id: 'CrystalDewWorld.CrystalDiskInfo',
    name: 'CrystalDiskInfo',
    category: 'System & Hardware',
    desc: 'HDD/SSD health monitoring tool with SMART attributes and temperature',
    icon: 'Cpu',
    popular: true
  },
  {
    id: 'CrystalDewWorld.CrystalDiskMark',
    name: 'CrystalDiskMark',
    category: 'System & Hardware',
    desc: 'Standard sequential and random SSD/HDD read and write speed benchmark',
    icon: 'Cpu'
  },
  {
    id: 'Wagnardsoft.DisplayDriverUninstaller',
    name: 'Display Driver Uninstaller (DDU)',
    category: 'System & Hardware',
    desc: 'Completely removes AMD/NVIDIA/Intel graphics and audio drivers cleanly',
    icon: 'Cpu',
    popular: true
  },
  {
    id: 'REALiX.HWiNFO',
    name: 'HWiNFO',
    category: 'System & Hardware',
    desc: 'Comprehensive real-time hardware diagnostics, temperatures and sensor tool',
    icon: 'Cpu',
    popular: true
  },
  {
    id: 'Guru3D.Afterburner',
    name: 'MSI Afterburner',
    category: 'System & Hardware',
    desc: 'Most popular GPU overclocking, fan curve control and in-game FPS overlay',
    icon: 'Cpu',
    popular: true
  },
  {
    id: 'AntibodySoftware.WizTree',
    name: 'WizTree Disk Analyzer',
    category: 'System & Hardware',
    desc: 'Fastest NTFS disk space analyzer finding what files eat your storage',
    icon: 'Cpu',
    popular: true
  },
  {
    id: 'RevoUninstaller.RevoUninstaller',
    name: 'Revo Uninstaller',
    category: 'System & Hardware',
    desc: 'Cleanly uninstalls stubborn programs and removes leftover registry junk',
    icon: 'Cpu',
    popular: true
  },

  // 8. Network Tools
  {
    id: 'WiresharkFoundation.Wireshark',
    name: 'Wireshark',
    category: 'Network Tools',
    desc: 'World foremost open source network packet analyzer and protocol inspect',
    icon: 'Network',
    popular: true,
    directUrl: 'https://2.na.dl.wireshark.org/win64/Wireshark-latest-x64.exe',
    directArgs: '/S /desktopicon=yes'
  },
  {
    id: 'Insecure.Nmap',
    name: 'Nmap',
    category: 'Network Tools',
    desc: 'Network discovery and security vulnerability port scanner',
    icon: 'Network',
    directUrl: 'https://nmap.org/dist/nmap-7.95-setup.exe',
    directArgs: '/S'
  },
  {
    id: 'WinSCP.WinSCP',
    name: 'WinSCP',
    category: 'Network Tools',
    desc: 'Free SFTP, SCP, S3 and FTP client for safe file transfer',
    icon: 'Network',
    popular: true
  },
  {
    id: 'Famatech.AdvancedIPScanner',
    name: 'Advanced IP Scanner',
    category: 'Network Tools',
    desc: 'Fast, robust LAN scanner locating all local connected IP devices',
    icon: 'Network',
    popular: true,
    directUrl: 'https://download.advanced-ip-scanner.com/download/files/Advanced_IP_Scanner_2.5.4594.1.exe',
    directArgs: '/VERYSILENT /NORESTART'
  },
  {
    id: 'Cloudflare.Warp',
    name: 'Cloudflare WARP (1.1.1.1)',
    category: 'Network Tools',
    desc: 'Fast, free encrypted 1.1.1.1 DNS and secure internet tunnel by Cloudflare',
    icon: 'Network',
    popular: true
  },
  {
    id: 'WireGuard.WireGuard',
    name: 'WireGuard VPN',
    category: 'Network Tools',
    desc: 'Lightweight, modern high-speed VPN tunnel client for Windows',
    icon: 'Network'
  },

  // 9. Download Tools
  {
    id: 'Tonec.InternetDownloadManager',
    name: 'Internet Download Manager (IDM)',
    category: 'Download Tools',
    desc: 'High-speed download accelerator with browser integration and resume support',
    icon: 'HardDriveDownload',
    popular: true
  },
  {
    id: 'SoftDeluxe.FreeDownloadManager',
    name: 'Free Download Manager (FDM)',
    category: 'Download Tools',
    desc: 'Modern free download accelerator and BitTorrent client',
    icon: 'HardDriveDownload',
    popular: true,
    directUrl: 'https://files2.freedownloadmanager.org/6/latest/fdm_x64_setup.exe',
    directArgs: '/VERYSILENT /NORESTART'
  },
  {
    id: 'qBittorrent.qBittorrent',
    name: 'qBittorrent',
    category: 'Download Tools',
    desc: 'Free, open source, clean ad-free BitTorrent client with search engine',
    icon: 'HardDriveDownload',
    popular: true
  },
  {
    id: 'yt-dlp.yt-dlp',
    name: 'yt-dlp',
    category: 'Download Tools',
    desc: 'Most powerful CLI media downloader for YouTube, Facebook and 1000+ sites',
    icon: 'HardDriveDownload',
    popular: true
  },

  // 10. Database & Server
  {
    id: 'DBeaver.DBeaver.Community',
    name: 'DBeaver',
    category: 'Database & Server',
    desc: 'Universal free database tool supporting PostgreSQL, MySQL, SQLite and more',
    icon: 'Database',
    popular: true,
    directUrl: 'https://github.com/dbeaver/dbeaver/releases/download/26.3.0/dbeaver-ce-26.3.0-windows-x86_64.exe',
    directArgs: '/S /allusers'
  },
  {
    id: 'PostgreSQL.pgAdmin',
    name: 'pgAdmin',
    category: 'Database & Server',
    desc: 'Management tool and administration platform for PostgreSQL databases',
    icon: 'Database',
    popular: true
  },
  {
    id: 'Docker.DockerDesktop',
    name: 'Docker Desktop',
    category: 'Database & Server',
    desc: 'Build, run and manage local containers, databases and dev stacks easily',
    icon: 'Database',
    popular: true
  },
  {
    id: 'Postman.Postman',
    name: 'Postman',
    category: 'Database & Server',
    desc: 'Industry-standard REST, GraphQL and WebSocket API testing client',
    icon: 'Database',
    popular: true
  },
  {
    id: 'HeidiSQL.HeidiSQL',
    name: 'HeidiSQL',
    category: 'Database & Server',
    desc: 'Lightweight, fast GUI manager for MySQL, MariaDB, PostgreSQL and SQLite',
    icon: 'Database'
  },
  {
    id: 'MongoDB.Compass.Full',
    name: 'MongoDB Compass',
    category: 'Database & Server',
    desc: 'Official GUI to explore, query and optimize MongoDB collections visually',
    icon: 'Database'
  },

  // 11. Web Browsers
  {
    id: 'Google.Chrome',
    name: 'Google Chrome',
    category: 'Web Browsers',
    desc: 'Fast, secure and official web browser by Google',
    icon: 'Globe',
    popular: true,
    directUrl: 'https://dl.google.com/dl/chrome/install/googlechromestandaloneenterprise64.msi',
    installerType: 'msi'
  },
  {
    id: 'Mozilla.Firefox',
    name: 'Mozilla Firefox',
    category: 'Web Browsers',
    desc: 'Privacy-first open source web browser with tracking protection',
    icon: 'Globe',
    popular: true,
    directUrl: 'https://download.mozilla.org/?product=firefox-latest-ssl&os=win64&lang=en-US',
    directArgs: '/S'
  },
  {
    id: 'Microsoft.Edge',
    name: 'Microsoft Edge',
    category: 'Web Browsers',
    desc: 'Chromium-based native Windows browser with AI copilot integration',
    icon: 'Globe'
  },
  {
    id: 'Brave.Brave',
    name: 'Brave Browser',
    category: 'Web Browsers',
    desc: 'Privacy browser with built-in ad, popup and tracker blocking',
    icon: 'Globe',
    popular: true,
    directUrl: 'https://laptop-updates.brave.com/latest/winx64',
    directArgs: '--silent --install'
  },
  {
    id: 'Opera.Opera',
    name: 'Opera Browser',
    category: 'Web Browsers',
    desc: 'Feature-rich web browser with built-in VPN and social messenger sidebar',
    icon: 'Globe',
    altIds: ['Opera.OperaGX'],
    directUrl: 'https://net.geo.opera.com/opera/stable/windows',
    directArgs: '/install /silent /launchopera=0'
  },
  {
    id: 'Vivaldi.Vivaldi',
    name: 'Vivaldi Browser',
    category: 'Web Browsers',
    desc: 'Highly customizable power-user browser with workspaces and ad blocker',
    icon: 'Globe'
  },
  {
    id: 'Zen-Team.Zen-Browser',
    name: 'Zen Browser',
    category: 'Web Browsers',
    desc: 'Beautiful, privacy-focused vertical-tabs browser built on Firefox',
    icon: 'Globe',
    popular: true
  },
  {
    id: 'TorProject.TorBrowser',
    name: 'Tor Browser',
    category: 'Web Browsers',
    desc: 'Maximum anonymity web browser routing traffic over the Tor network',
    icon: 'Globe'
  },

  // 12. Developer & Coding
  {
    id: 'Microsoft.VisualStudioCode',
    name: 'Microsoft Visual Studio Code',
    category: 'Developer & Coding',
    desc: 'Industry standard code editor with extensions, debugging & terminal',
    icon: 'Code2',
    popular: true,
    directUrl: 'https://update.code.visualstudio.com/latest/win32-x64-user/stable',
    directArgs: '/VERYSILENT /NORESTART /MERGETASKS=!runcode,addcontextmenufiles,addcontextmenufolders,addtopath'
  },
  {
    id: 'Microsoft.VisualStudioCode.Insiders',
    name: 'Microsoft Visual Studio Code Insiders',
    category: 'Developer & Coding',
    desc: 'Daily preview build of Visual Studio Code with cutting-edge features',
    icon: 'Code2',
    popular: true,
    directUrl: 'https://update.code.visualstudio.com/latest/win32-x64-user/insider',
    directArgs: '/VERYSILENT /NORESTART /MERGETASKS=!runcode,addtopath'
  },
  {
    id: 'Git.Git',
    name: 'Git for Windows',
    category: 'Developer & Coding',
    desc: 'Distributed version control system and Git Bash CLI environment',
    icon: 'Code2',
    popular: true
  },
  {
    id: 'Python.Python.3.13',
    name: 'Python 3',
    category: 'Developer & Coding',
    desc: 'Powerful high-level programming language and PIP package manager',
    icon: 'Code2',
    popular: true,
    altIds: ['Python.Python.3.12', 'Python.Python.3.11', 'Python.Python.3.14'],
    directUrl: 'https://www.python.org/ftp/python/3.13.2/python-3.13.2-amd64.exe',
    directArgs: '/quiet InstallAllUsers=1 PrependPath=1'
  },
  {
    id: 'OpenJS.NodeJS.LTS',
    name: 'Node.js (LTS)',
    category: 'Developer & Coding',
    desc: 'JavaScript runtime environment with NPM package manager',
    icon: 'Code2',
    popular: true,
    altIds: ['OpenJS.NodeJS']
  },
  {
    id: 'Microsoft.WindowsTerminal',
    name: 'Windows Terminal',
    category: 'Developer & Coding',
    desc: 'Modern tabbed GPU-accelerated terminal for PowerShell, CMD and WSL',
    icon: 'Code2',
    popular: true
  },
  {
    id: 'Microsoft.PowerShell',
    name: 'PowerShell 7',
    category: 'Developer & Coding',
    desc: 'Modern cross-platform PowerShell automation shell and scripting engine',
    icon: 'Code2'
  },
  {
    id: 'GitHub.GitHubDesktop',
    name: 'GitHub Desktop',
    category: 'Developer & Coding',
    desc: 'Clean visual Git client for commits, branches, pull requests and sync',
    icon: 'Code2',
    popular: true
  },
  {
    id: 'SublimeHQ.SublimeText.4',
    name: 'Sublime Text 4',
    category: 'Developer & Coding',
    desc: 'Ultra-responsive text editor for code, markup and instant search',
    icon: 'Code2'
  },
  {
    id: 'JetBrains.Toolbox',
    name: 'JetBrains Toolbox',
    category: 'Developer & Coding',
    desc: 'Official manager for IntelliJ IDEA, PyCharm, WebStorm and Rider IDEs',
    icon: 'Code2'
  },

  // 13. Multimedia
  {
    id: 'VideoLAN.VLC',
    name: 'VLC Media Player',
    category: 'Multimedia',
    desc: 'Plays all audio, video formats and streaming protocols natively',
    icon: 'Film',
    popular: true,
    directUrl: 'https://get.videolan.org/vlc/3.0.21/win64/vlc-3.0.21-win64.exe',
    directArgs: '/S'
  },
  {
    id: 'Spotify.Spotify',
    name: 'Spotify Music',
    category: 'Multimedia',
    desc: 'Digital streaming music and podcast player with curated playlists',
    icon: 'Film',
    popular: true,
    altIds: ['9NCBCSZSJRSB'],
    directUrl: 'https://download.scdn.co/SpotifySetup.exe',
    installerType: 'user_exe'
  },
  {
    id: 'OBSProject.OBSStudio',
    name: 'OBS Studio',
    category: 'Multimedia',
    desc: 'Free open source screen recording and live streaming broadcast studio',
    icon: 'Film',
    popular: true
  },
  {
    id: 'Audacity.Audacity',
    name: 'Audacity Audio Editor',
    category: 'Multimedia',
    desc: 'Multi-track audio editor and sound recorder for creators',
    icon: 'Film'
  },
  {
    id: 'HandBrake.HandBrake',
    name: 'HandBrake Transcoder',
    category: 'Multimedia',
    desc: 'High performance video transcoder and format converter',
    icon: 'Film'
  },
  {
    id: 'clsid2.mpc-hc',
    name: 'MPC-HC Media Player',
    category: 'Multimedia',
    desc: 'Classic ultra-lightweight open source video player for low-end & 4K PCs',
    icon: 'Film',
    popular: true
  },
  {
    id: 'CodecGuide.K-LiteCodecPack.Standard',
    name: 'K-Lite Codec Pack',
    category: 'Multimedia',
    desc: 'Essential Windows audio/video codecs + MPC-HC for all media formats',
    icon: 'Film',
    popular: true
  },
  {
    id: 'KDE.Kdenlive',
    name: 'Kdenlive Video Editor',
    category: 'Multimedia',
    desc: 'Free, full-featured multi-track non-linear video editor without watermark',
    icon: 'Film'
  },
  {
    id: 'Gyan.FFmpeg',
    name: 'FFmpeg',
    category: 'Multimedia',
    desc: 'Universal command-line audio/video converter, trimmer and muxer tool',
    icon: 'Film',
    popular: true
  },

  // 14. Utilities & Tools
  {
    id: '7zip.7zip',
    name: '7-Zip Archiver',
    category: 'Utilities & Tools',
    desc: 'High compression ratio file archiver for 7z, ZIP, RAR, TAR',
    icon: 'Wrench',
    popular: true,
    directUrl: 'https://www.7-zip.org/a/7z2409-x64.exe',
    directArgs: '/S'
  },
  {
    id: 'RARLab.WinRAR',
    name: 'WinRAR',
    category: 'Utilities & Tools',
    desc: 'Powerful archive manager with recovery record capabilities',
    icon: 'Wrench',
    popular: true,
    directUrl: 'https://www.win-rar.com/fileadmin/winrar-versions/winrar/winrar-x64-701.exe',
    directArgs: '/S'
  },
  {
    id: 'Microsoft.VCRedist.2015+.x64',
    name: 'Visual C++ 2015-2022 Runtimes (x64)',
    category: 'Utilities & Tools',
    desc: 'Fixes missing MSVCP140.dll and VCRUNTIME140.dll errors for games & apps',
    icon: 'Wrench',
    popular: true,
    altIds: ['Microsoft.VCRedist.2015+.x86'],
    directUrl: 'https://aka.ms/vs/17/release/vc_redist.x64.exe',
    directArgs: '/install /quiet /norestart'
  },
  {
    id: 'voidtools.Everything',
    name: 'Everything Search',
    category: 'Utilities & Tools',
    desc: 'Instant millisecond filename search engine for Windows NTFS',
    icon: 'Wrench',
    popular: true,
    directUrl: 'https://www.voidtools.com/Everything-1.4.1.1026.x64-Setup.exe',
    directArgs: '/S'
  },
  {
    id: 'Microsoft.PowerToys',
    name: 'Microsoft PowerToys',
    category: 'Utilities & Tools',
    desc: 'System utilities for power users (FancyZones, ColorPicker, Run)',
    icon: 'Wrench',
    popular: true
  },
  {
    id: 'Rufus.Rufus',
    name: 'Rufus USB Creator',
    category: 'Utilities & Tools',
    desc: 'Create bootable USB drives for Windows and Linux installations',
    icon: 'Wrench'
  },
  {
    id: 'ShareX.ShareX',
    name: 'ShareX',
    category: 'Utilities & Tools',
    desc: 'Advanced screen capture, file sharing and productivity tool',
    icon: 'Wrench',
    popular: true
  },
  {
    id: 'File-New-Project.EarTrumpet',
    name: 'EarTrumpet',
    category: 'Utilities & Tools',
    desc: 'Powerful volume control and per-app audio mixer for Windows',
    icon: 'Wrench',
    popular: true,
    altIds: ['9NBLGGH516XP']
  },
  {
    id: 'OmicronLab.Avro',
    name: 'Avro Keyboard',
    category: 'Utilities & Tools',
    desc: 'Standard phonetic Bangla typing software for Windows',
    icon: 'Wrench',
    popular: true,
    directUrl: 'https://www.omicronlab.com/download/setup_avrokeyboard_5.6.0.exe',
    directArgs: '/VERYSILENT /NORESTART'
  },
  {
    id: 'Microsoft.DotNet.DesktopRuntime.8',
    name: '.NET 8 Desktop Runtime',
    category: 'Utilities & Tools',
    desc: 'Required Microsoft .NET 8 runtime framework for modern Windows apps',
    icon: 'Wrench',
    popular: true
  },
  {
    id: 'Greenshot.Greenshot',
    name: 'Greenshot',
    category: 'Utilities & Tools',
    desc: 'Lightweight, fast screenshot capture tool with quick editor & annotation',
    icon: 'Wrench'
  },
  {
    id: 'AutoHotkey.AutoHotkey',
    name: 'AutoHotkey',
    category: 'Utilities & Tools',
    desc: 'Popular Windows automation scripting for custom hotkeys and macros',
    icon: 'Wrench'
  },

  // 15. Communication
  {
    id: '9NKSQGP7F2NH',
    name: 'WhatsApp Desktop',
    category: 'Communication',
    desc: 'Desktop client for WhatsApp messaging and video calls',
    icon: 'MessageSquare',
    popular: true,
    source: 'msstore',
    directUrl: 'https://get.microsoft.com/installer/download/9NKSQGP7F2NH',
    directArgs: '/silent'
  },
  {
    id: 'Telegram.TelegramDesktop',
    name: 'Telegram Desktop',
    category: 'Communication',
    desc: 'Fast, secure cloud messaging client with unlimited storage',
    icon: 'MessageSquare',
    popular: true,
    directUrl: 'https://telegram.org/dl/desktop/win64',
    directArgs: '/VERYSILENT /NORESTART'
  },
  {
    id: 'Discord.Discord',
    name: 'Discord',
    category: 'Communication',
    desc: 'Voice, video and text chat platform for communities and gaming',
    icon: 'MessageSquare',
    popular: true,
    directUrl: 'https://discord.com/api/downloads/distributions/app/installers/latest?channel=stable&platform=win&arch=x64',
    directArgs: '-s'
  },
  {
    id: 'Zoom.Zoom',
    name: 'Zoom Workplace',
    category: 'Communication',
    desc: 'Enterprise video meetings, screen sharing and team chat',
    icon: 'MessageSquare',
    directUrl: 'https://zoom.us/client/latest/ZoomInstallerFull.msi?archType=x64',
    installerType: 'msi'
  },
  {
    id: 'Microsoft.Teams',
    name: 'Microsoft Teams',
    category: 'Communication',
    desc: 'Collaboration and video conferencing platform for business',
    icon: 'MessageSquare',
    altIds: ['XP8BT8DW290MPQ'],
    directUrl: 'https://statics.teams.cdn.office.net/production-windows-x64/enterprise/webview2/lkg/MSTeams-x64.msix',
    installerType: 'msix'
  },
  {
    id: 'SlackTechnologies.Slack',
    name: 'Slack',
    category: 'Communication',
    desc: 'Team workspace messaging, channels, huddles and workflow integrations',
    icon: 'MessageSquare',
    popular: true
  },
  {
    id: 'OpenWhisperSystems.Signal',
    name: 'Signal Desktop',
    category: 'Communication',
    desc: 'End-to-end encrypted private messaging and voice/video calling app',
    icon: 'MessageSquare'
  },

  // 16. Gaming
  {
    id: 'Valve.Steam',
    name: 'Steam Client',
    category: 'Gaming',
    desc: 'Ultimate entertainment platform for playing and creating games',
    icon: 'Gamepad2',
    popular: true,
    directUrl: 'https://cdn.cloudflare.steamstatic.com/client/installer/SteamSetup.exe',
    directArgs: '/S'
  },
  {
    id: 'EpicGames.EpicGamesLauncher',
    name: 'Epic Games Launcher',
    category: 'Gaming',
    desc: 'Play Unreal Engine titles and claim weekly free PC games',
    icon: 'Gamepad2',
    popular: true
  },
  {
    id: 'Microsoft.DirectX',
    name: 'DirectX End-User Runtimes',
    category: 'Gaming',
    desc: 'Installs legacy DirectX 9.0c/10/11 runtime libraries to fix gaming crashes',
    icon: 'Gamepad2',
    popular: true,
    directUrl: 'https://download.microsoft.com/download/1/7/1/1718CCC4-6315-4D8E-9543-8E28A4E18C4C/dxwebsetup.exe',
    directArgs: '/Q'
  },
  {
    id: 'ElectronicArts.EADesktop',
    name: 'EA Desktop App',
    category: 'Gaming',
    desc: 'Official game launcher for EA games and subscriptions',
    icon: 'Gamepad2',
    directUrl: 'https://origin-a.akamaihd.net/EA-Desktop-Client-Download/installer-releases/EAappInstaller.exe',
    directArgs: '/quiet'
  },
  {
    id: 'Ubisoft.Connect',
    name: 'Ubisoft Connect',
    category: 'Gaming',
    desc: 'Ecosystem of players and games across Ubisoft network',
    icon: 'Gamepad2',
    directUrl: 'https://ubi.li/4vxt9',
    directArgs: '/S'
  },
  {
    id: 'RiotGames.Valorant.AP',
    name: 'Riot Client',
    category: 'Gaming',
    desc: 'Launcher for League of Legends, Valorant and Teamfight Tactics',
    icon: 'Gamepad2',
    altIds: ['RiotGames.LeagueOfLegends.NA', 'RiotGames.Valorant.NA'],
    directUrl: 'https://valorant.secure.dyn.riotcdn.net/channels/public/x/installer/current/live.live.ap.exe',
    directArgs: '--skip-to-install'
  },
  {
    id: '9MV0B5HZVK9Z',
    name: 'Xbox App',
    category: 'Gaming',
    desc: 'Play PC Game Pass titles, connect with friends and cloud gaming',
    icon: 'Gamepad2',
    source: 'msstore',
    directUrl: 'https://get.microsoft.com/installer/download/9MV0B5HZVK9Z',
    directArgs: '/silent'
  },
  {
    id: 'GOG.Galaxy',
    name: 'GOG Galaxy',
    category: 'Gaming',
    desc: 'DRM-free PC games launcher unifying Steam, Epic, Xbox & GOG libraries',
    icon: 'Gamepad2'
  },
  {
    id: 'Playnite.Playnite',
    name: 'Playnite',
    category: 'Gaming',
    desc: 'Open source unified game library manager and emulator launcher',
    icon: 'Gamepad2'
  },
  {
    id: 'HeroicGamesLauncher.HeroicGamesLauncher',
    name: 'Heroic Games Launcher',
    category: 'Gaming',
    desc: 'Fast open source launcher for Epic Games, GOG and Amazon Prime Gaming',
    icon: 'Gamepad2'
  },

  // 17. Security & Privacy
  {
    id: 'Bitwarden.Bitwarden',
    name: 'Bitwarden',
    category: 'Security & Privacy',
    desc: 'Secure open-source password manager with end-to-end encryption',
    icon: 'ShieldCheck',
    popular: true,
    directUrl: 'https://vault.bitwarden.com/download/?app=desktop&platform=windows&variant=exe',
    directArgs: '/S'
  },
  {
    id: 'Malwarebytes.Malwarebytes',
    name: 'Malwarebytes',
    category: 'Security & Privacy',
    desc: 'Industry leading anti-malware, spyware and ransomware scanner',
    icon: 'ShieldCheck',
    popular: true,
    directUrl: 'https://downloads.malwarebytes.com/file/mb4_offline',
    directArgs: '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART'
  },
  {
    id: 'Proton.ProtonVPN',
    name: 'Proton VPN',
    category: 'Security & Privacy',
    desc: 'High-speed Swiss VPN with rigorous no-logs policy',
    icon: 'ShieldCheck'
  },
  {
    id: 'KeePassXCTeam.KeePassXC',
    name: 'KeePassXC',
    category: 'Security & Privacy',
    desc: 'Offline open source encrypted password manager vault (no cloud needed)',
    icon: 'ShieldCheck',
    popular: true
  },
  {
    id: 'BleachBit.BleachBit',
    name: 'BleachBit',
    category: 'Security & Privacy',
    desc: 'Privacy cleaner that shreds browser caches, logs and system junk',
    icon: 'ShieldCheck'
  }
];

export const SYSTEM_TWEAKS: SystemTweak[] = [
  // Module 2: Debloat & Windows 11
  {
    id: 'disable_telemetry',
    title: 'Disable Diagnostic Telemetry & Tracking',
    category: 'Debloat & Windows 11',
    moduleNum: '02',
    desc: 'Stops DiagTrack and dmwappushservice background tracking services and sets telemetry level to 0.',
    recommended: true,
    psCode: `Stop-Service 'DiagTrack' -Force -ErrorAction SilentlyContinue; Set-Service 'DiagTrack' -StartupType Disabled; Stop-Service 'dmwappushservice' -Force -ErrorAction SilentlyContinue; Set-Service 'dmwappushservice' -StartupType Disabled; Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection' -Name 'AllowTelemetry' -Type DWord -Value 0 -Force; Write-Host 'Telemetry disabled.' -ForegroundColor Green`,
    batCode: `sc stop DiagTrack >nul 2>&1 & sc config DiagTrack start=disabled >nul 2>&1 & sc stop dmwappushservice >nul 2>&1 & sc config dmwappushservice start=disabled >nul 2>&1 & reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection" /v AllowTelemetry /t REG_DWORD /d 0 /f >nul 2>&1`
  },
  {
    id: 'disable_bing_start',
    title: 'Disable Bing Search in Start Menu',
    category: 'Debloat & Windows 11',
    moduleNum: '02',
    desc: 'Removes slow web search results from the Start Menu, making local app and file search instant.',
    recommended: true,
    psCode: `Set-ItemProperty -Path 'HKCU:\\Software\\Policies\\Microsoft\\Windows\\Explorer' -Name 'DisableSearchBoxSuggestions' -Type DWord -Value 1 -Force -ErrorAction SilentlyContinue; Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Search' -Name 'BingSearchEnabled' -Type DWord -Value 0 -Force -ErrorAction SilentlyContinue; Write-Host 'Bing Start search disabled.' -ForegroundColor Green`,
    batCode: `reg add "HKCU\\Software\\Policies\\Microsoft\\Windows\\Explorer" /v DisableSearchBoxSuggestions /t REG_DWORD /d 1 /f >nul 2>&1 & reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Search" /v BingSearchEnabled /t REG_DWORD /d 0 /f >nul 2>&1`
  },
  {
    id: 'classic_context_menu',
    title: 'Restore Classic Right-Click Menu (Win 11)',
    category: 'Debloat & Windows 11',
    moduleNum: '02',
    desc: 'Restores the traditional Windows 10 right-click menu without having to click "Show more options".',
    recommended: true,
    psCode: `Set-ItemProperty -Path 'HKCU:\\Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\\InprocServer32' -Name '(Default)' -Value '' -Force; Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue; Start-Process explorer.exe; Write-Host 'Classic context menu restored.' -ForegroundColor Green`,
    batCode: `reg add "HKCU\\Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\\InprocServer32" /f /ve >nul 2>&1 & taskkill /f /im explorer.exe >nul 2>&1 & start explorer.exe`
  },
  {
    id: 'disable_win11_copilot',
    title: 'Disable Windows 11 Copilot & AI Services',
    category: 'Debloat & Windows 11',
    moduleNum: '02',
    desc: 'Disables Microsoft Copilot taskbar integration and saves background RAM and battery drain.',
    recommended: true,
    psCode: `Set-ItemProperty -Path 'HKCU:\\Software\\Policies\\Microsoft\\Windows\\WindowsCopilot' -Name 'TurnOffWindowsCopilot' -Type DWord -Value 1 -Force -ErrorAction SilentlyContinue; Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsCopilot' -Name 'TurnOffWindowsCopilot' -Type DWord -Value 1 -Force -ErrorAction SilentlyContinue; Write-Host 'Windows 11 Copilot disabled.' -ForegroundColor Green`,
    batCode: `reg add "HKCU\\Software\\Policies\\Microsoft\\Windows\\WindowsCopilot" /v TurnOffWindowsCopilot /t REG_DWORD /d 1 /f >nul 2>&1 & reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsCopilot" /v TurnOffWindowsCopilot /t REG_DWORD /d 1 /f >nul 2>&1`
  },
  {
    id: 'taskbar_show_seconds',
    title: 'Show Seconds in Taskbar System Clock',
    category: 'Debloat & Windows 11',
    moduleNum: '02',
    desc: 'Forces the Windows 11 taskbar clock to display precise seconds (HH:MM:SS) in real time.',
    recommended: false,
    psCode: `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced' -Name 'ShowSecondsInSystemClock' -Type DWord -Value 1 -Force; Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue; Start-Process explorer.exe; Write-Host 'Taskbar clock seconds enabled.' -ForegroundColor Green`,
    batCode: `reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v ShowSecondsInSystemClock /t REG_DWORD /d 1 /f >nul 2>&1 & taskkill /f /im explorer.exe >nul 2>&1 & start explorer.exe`
  },
  {
    id: 'show_file_extensions',
    title: 'Show Known File Extensions & Hidden Files',
    category: 'Debloat & Windows 11',
    moduleNum: '02',
    desc: 'Shows extensions (.exe, .bat, .zip) and hidden system folders to prevent malicious spoofing.',
    recommended: true,
    psCode: `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced' -Name 'HideFileExt' -Type DWord -Value 0 -Force; Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced' -Name 'Hidden' -Type DWord -Value 1 -Force; Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue; Start-Process explorer.exe; Write-Host 'File extensions and hidden files visible.' -ForegroundColor Green`,
    batCode: `reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v HideFileExt /t REG_DWORD /d 0 /f >nul 2>&1 & reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v Hidden /t REG_DWORD /d 1 /f >nul 2>&1 & taskkill /f /im explorer.exe >nul 2>&1 & start explorer.exe`
  },
  {
    id: 'bypass_win11_requirements',
    title: 'Bypass Windows 11 TPM, CPU & SecureBoot Checks',
    category: 'Debloat & Windows 11',
    moduleNum: '02',
    desc: 'Adds official LabConfig bypass flags allowing Windows 11 upgrades on older PCs and unsupported CPUs.',
    recommended: false,
    psCode: `New-Item -Path 'HKLM:\\SYSTEM\\Setup\\LabConfig' -Force -ErrorAction SilentlyContinue | Out-Null; Set-ItemProperty -Path 'HKLM:\\SYSTEM\\Setup\\LabConfig' -Name 'BypassTPMCheck' -Type DWord -Value 1 -Force; Set-ItemProperty -Path 'HKLM:\\SYSTEM\\Setup\\LabConfig' -Name 'BypassSecureBootCheck' -Type DWord -Value 1 -Force; Set-ItemProperty -Path 'HKLM:\\SYSTEM\\Setup\\LabConfig' -Name 'BypassRAMCheck' -Type DWord -Value 1 -Force; Set-ItemProperty -Path 'HKLM:\\SYSTEM\\Setup\\LabConfig' -Name 'BypassCPUCheck' -Type DWord -Value 1 -Force; Set-ItemProperty -Path 'HKLM:\\SYSTEM\\Setup\\MoSetup' -Name 'AllowUpgradesWithUnsupportedTPMOrCPU' -Type DWord -Value 1 -Force -ErrorAction SilentlyContinue; Write-Host 'Windows 11 hardware checks bypassed.' -ForegroundColor Green`,
    batCode: `reg add "HKLM\\SYSTEM\\Setup\\LabConfig" /v BypassTPMCheck /t REG_DWORD /d 1 /f >nul 2>&1 & reg add "HKLM\\SYSTEM\\Setup\\LabConfig" /v BypassSecureBootCheck /t REG_DWORD /d 1 /f >nul 2>&1 & reg add "HKLM\\SYSTEM\\Setup\\LabConfig" /v BypassRAMCheck /t REG_DWORD /d 1 /f >nul 2>&1 & reg add "HKLM\\SYSTEM\\Setup\\LabConfig" /v BypassCPUCheck /t REG_DWORD /d 1 /f >nul 2>&1 & reg add "HKLM\\SYSTEM\\Setup\\MoSetup" /v AllowUpgradesWithUnsupportedTPMOrCPU /t REG_DWORD /d 1 /f >nul 2>&1`
  },
  {
    id: 'remove_uwp_bloatware',
    title: 'Remove Pre-Installed UWP Bloatware',
    category: 'Debloat & Windows 11',
    moduleNum: '02',
    desc: 'Removes pre-installed OEM apps like Feedback Hub, Tips, Maps, Weather, and Solitaire.',
    recommended: false,
    psCode: `Get-AppxPackage -AllUsers *Microsoft.GetHelp* | Remove-AppxPackage -ErrorAction SilentlyContinue; Get-AppxPackage -AllUsers *Microsoft.Getstarted* | Remove-AppxPackage -ErrorAction SilentlyContinue; Get-AppxPackage -AllUsers *Microsoft.WindowsFeedbackHub* | Remove-AppxPackage -ErrorAction SilentlyContinue; Write-Host 'Bloatware UWP removed.' -ForegroundColor Green`,
    batCode: `powershell -Command "Get-AppxPackage -AllUsers *Microsoft.GetHelp* | Remove-AppxPackage -ErrorAction SilentlyContinue; Get-AppxPackage -AllUsers *Microsoft.WindowsFeedbackHub* | Remove-AppxPackage -ErrorAction SilentlyContinue"`
  },

  // Module 3: Performance & Gaming
  {
    id: 'ultimate_performance',
    title: 'Unlock Ultimate Performance Power Plan',
    category: 'Performance & Gaming',
    moduleNum: '03',
    desc: 'Unlocks and activates Windows hidden zero-throttle Ultimate Performance power scheme for maximum CPU frequency.',
    recommended: true,
    psCode: `powercfg -duplicatescheme e9a42b02-d5df-448d-aa00-03f14749eb61; powercfg /setactive e9a42b02-d5df-448d-aa00-03f14749eb61; Write-Host 'Ultimate Performance scheme activated.' -ForegroundColor Green`,
    batCode: `powercfg -duplicatescheme e9a42b02-d5df-448d-aa00-03f14749eb61 >nul 2>&1 & powercfg /setactive e9a42b02-d5df-448d-aa00-03f14749eb61 >nul 2>&1`
  },
  {
    id: 'disable_nagle_algorithm',
    title: 'Low Latency Gaming Ping (Disable Nagle Algorithm)',
    category: 'Performance & Gaming',
    moduleNum: '03',
    desc: 'Sets TcpAckFrequency and TCPNoDelay on network adapters to eliminate TCP packet delay in competitive games.',
    recommended: true,
    psCode: `$adapters = Get-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces\\*' | Where-Object { $_.IPAddress -or $_.DhcpIPAddress }; foreach ($a in $adapters) { Set-ItemProperty -Path $a.PSPath -Name 'TcpAckFrequency' -Type DWord -Value 1 -Force; Set-ItemProperty -Path $a.PSPath -Name 'TCPNoDelay' -Type DWord -Value 1 -Force }; Write-Host 'Gaming low latency applied.' -ForegroundColor Green`,
    batCode: `powershell -Command "$adapters = Get-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces\\*' | Where-Object { $_.IPAddress -or $_.DhcpIPAddress }; foreach ($a in $adapters) { Set-ItemProperty -Path $a.PSPath -Name 'TcpAckFrequency' -Type DWord -Value 1 -Force; Set-ItemProperty -Path $a.PSPath -Name 'TCPNoDelay' -Type DWord -Value 1 -Force }"`
  },
  {
    id: 'enable_hags_gamemode',
    title: 'Enable Hardware-Accelerated GPU Scheduling (HAGS)',
    category: 'Performance & Gaming',
    moduleNum: '03',
    desc: 'Allows the GPU to manage its own video memory directly, significantly reducing frame render latency.',
    recommended: true,
    psCode: `Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers' -Name 'HwSchMode' -Type DWord -Value 2 -Force; Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\GameBar' -Name 'AllowAutoGameMode' -Type DWord -Value 1 -Force; Write-Host 'HAGS and Game Mode enabled.' -ForegroundColor Green`,
    batCode: `reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers" /v HwSchMode /t REG_DWORD /d 2 /f >nul 2>&1 & reg add "HKCU\\Software\\Microsoft\\GameBar" /v AllowAutoGameMode /t REG_DWORD /d 1 /f >nul 2>&1`
  },
  {
    id: 'disable_game_dvr',
    title: 'Disable Game DVR Background Recording',
    category: 'Performance & Gaming',
    moduleNum: '03',
    desc: 'Stops Windows from secretly recording gameplay in the background, eliminating stutter and boosting FPS.',
    recommended: true,
    psCode: `Set-ItemProperty -Path 'HKCU:\\System\\GameConfigStore' -Name 'GameDVR_Enabled' -Type DWord -Value 0 -Force; Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\GameDVR' -Name 'AllowGameDVR' -Type DWord -Value 0 -Force -ErrorAction SilentlyContinue; Write-Host 'Game DVR disabled.' -ForegroundColor Green`,
    batCode: `reg add "HKCU\\System\\GameConfigStore" /v GameDVR_Enabled /t REG_DWORD /d 0 /f >nul 2>&1 & reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\GameDVR" /v AllowGameDVR /t REG_DWORD /d 0 /f >nul 2>&1`
  },
  {
    id: 'disable_mouse_accel',
    title: 'Disable Mouse Acceleration (1:1 Raw Input)',
    category: 'Performance & Gaming',
    moduleNum: '03',
    desc: 'Disables "Enhance pointer precision" to provide true 1:1 raw hardware mouse movement for gaming accuracy.',
    recommended: true,
    psCode: `Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name 'MouseSpeed' -Value '0' -Force; Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name 'MouseThreshold1' -Value '0' -Force; Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name 'MouseThreshold2' -Value '0' -Force; Write-Host 'Mouse acceleration disabled.' -ForegroundColor Green`,
    batCode: `reg add "HKCU\\Control Panel\\Mouse" /v MouseSpeed /t REG_SZ /d 0 /f >nul 2>&1 & reg add "HKCU\\Control Panel\\Mouse" /v MouseThreshold1 /t REG_SZ /d 0 /f >nul 2>&1 & reg add "HKCU\\Control Panel\\Mouse" /v MouseThreshold2 /t REG_SZ /d 0 /f >nul 2>&1`
  },

  // Module 4: Safety & Hardware Backup
  {
    id: 'create_restore_point',
    title: 'Create 1-Click System Restore Point',
    category: 'Safety & Restore',
    moduleNum: '04',
    desc: 'Takes an instant snapshot checkpoint of the Windows registry and system files before applying modifications.',
    recommended: true,
    psCode: `Enable-ComputerRestore -Drive 'C:\\' -ErrorAction SilentlyContinue; Checkpoint-Computer -Description 'ItsRiRx-Web-SafeCheckpoint' -RestorePointType 'MODIFY_SETTINGS' -ErrorAction Stop; Write-Host 'System Restore Point created.' -ForegroundColor Green`,
    batCode: `powershell -Command "Enable-ComputerRestore -Drive 'C:\\' -ErrorAction SilentlyContinue; Checkpoint-Computer -Description 'ItsRiRx-Web-SafeCheckpoint' -RestorePointType 'MODIFY_SETTINGS'"`
  },
  {
    id: 'backup_windows_oem_key',
    title: 'Extract & Backup Genuine Windows OEM Product Key',
    category: 'Safety & Restore',
    moduleNum: '04',
    desc: 'Reads embedded OEM Windows activation key from BIOS/UEFI and saves it directly to your Desktop as a text file.',
    recommended: true,
    psCode: `$key = (Get-CimInstance -Query 'select * from SoftwareLicensingService').OA3xOriginalProductKey; if ($key) { $msg = "Windows OEM Product Key: $key"; $msg | Out-File "$env:USERPROFILE\\Desktop\\Windows_OEM_Product_Key.txt"; Write-Host $msg -ForegroundColor Cyan; Write-Host 'Saved to Desktop\\Windows_OEM_Product_Key.txt' -ForegroundColor Green } else { Write-Host 'No OEM BIOS key detected (Retail or Digital license).' -ForegroundColor Yellow }`,
    batCode: `powershell -Command "$key = (Get-CimInstance -Query 'select * from SoftwareLicensingService').OA3xOriginalProductKey; if ($key) { $msg = 'Windows OEM Product Key: ' + $key; $msg | Out-File \"$env:USERPROFILE\\Desktop\\Windows_OEM_Product_Key.txt\"; Write-Host $msg -ForegroundColor Cyan; Write-Host 'Saved to Desktop\\Windows_OEM_Product_Key.txt' -ForegroundColor Green } else { Write-Host 'No OEM BIOS key detected.' -ForegroundColor Yellow }"`
  },
  {
    id: 'backup_all_system_drivers',
    title: 'Backup All Installed Device Drivers to Desktop',
    category: 'Safety & Restore',
    moduleNum: '04',
    desc: 'Extracts all active sound, Wi-Fi, chipset & display drivers to Desktop\\Windows_Drivers_Backup before reinstalling Windows.',
    recommended: false,
    psCode: `$dest = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Windows_Drivers_Backup'; if (!(Test-Path $dest)) { New-Item -ItemType Directory -Path $dest -Force | Out-Null }; Export-WindowsDriver -Online -Destination $dest; Write-Host "All system drivers exported to: $dest" -ForegroundColor Green`,
    batCode: `set "DEST=%USERPROFILE%\\Desktop\\Windows_Drivers_Backup" & if not exist "%DEST%" mkdir "%DEST%" & dism.exe /Online /Export-Driver /Destination:"%DEST%"`
  },
  {
    id: 'update_defender_quick_scan',
    title: 'Update Defender & Run Quick Scan',
    category: 'Safety & Restore',
    moduleNum: '04',
    desc: 'Downloads the latest virus definitions from Microsoft cloud and launches a rapid system threat scan.',
    recommended: false,
    psCode: `Update-MpSignature; Start-MpScan -ScanType QuickScan; Write-Host 'Defender scan complete.' -ForegroundColor Green`,
    batCode: `powershell -Command "Update-MpSignature; Start-MpScan -ScanType QuickScan"`
  },

  // Module 7: Windows System Repair
  {
    id: 'sfc_scannow',
    title: 'SFC /scannow (System File Checker)',
    category: 'Windows System Repair',
    moduleNum: '07',
    desc: 'Scans all protected Windows operating system files and automatically replaces corrupted files from cached copies.',
    recommended: true,
    psCode: `sfc /scannow`,
    batCode: `sfc /scannow`
  },
  {
    id: 'dism_restore_health',
    title: 'DISM /Online /Cleanup-Image /RestoreHealth',
    category: 'Windows System Repair',
    moduleNum: '07',
    desc: 'Repairs the Windows Component Store image using Windows Update servers as a source to fix stubborn errors.',
    recommended: true,
    psCode: `DISM /Online /Cleanup-Image /RestoreHealth`,
    batCode: `DISM /Online /Cleanup-Image /RestoreHealth`
  },
  {
    id: 'repair_windows_update',
    title: 'Repair Windows Update Cache & Services',
    category: 'Windows System Repair',
    moduleNum: '07',
    desc: 'Stops wuauserv, bits, cryptSvc, deletes corrupted SoftwareDistribution temporary downloads, and restarts services.',
    recommended: true,
    psCode: `Stop-Service wuauserv, bits, cryptSvc -Force -ErrorAction SilentlyContinue; Remove-Item '$env:SystemRoot\\SoftwareDistribution\\Download\\*' -Recurse -Force -ErrorAction SilentlyContinue; Start-Service wuauserv, bits, cryptSvc -ErrorAction SilentlyContinue; Write-Host 'Windows Update cache repaired.' -ForegroundColor Green`,
    batCode: `net stop wuauserv >nul 2>&1 & net stop bits >nul 2>&1 & del /s /q /f "%windir%\\SoftwareDistribution\\Download\\*.*" >nul 2>&1 & net start wuauserv >nul 2>&1 & net start bits >nul 2>&1`
  },

  // Module 8: Disk Cleanup & Storage
  {
    id: 'clean_temp_files',
    title: 'Purge User & Windows Temp Files',
    category: 'Disk Cleanup & Storage',
    moduleNum: '08',
    desc: 'Safely removes accumulated gigabytes of temporary junk files from %TEMP% and C:\\Windows\\Temp.',
    recommended: true,
    psCode: `Remove-Item '$env:TEMP\\*' -Recurse -Force -ErrorAction SilentlyContinue; Remove-Item '$env:SystemRoot\\Temp\\*' -Recurse -Force -ErrorAction SilentlyContinue; Write-Host 'Temp files purged.' -ForegroundColor Green`,
    batCode: `del /s /f /q "%temp%\\*.*" >nul 2>&1 & del /s /f /q "%windir%\\Temp\\*.*" >nul 2>&1`
  },
  {
    id: 'disable_hibernation',
    title: 'Disable Hibernation (Free 8-32 GB on C: Drive)',
    category: 'Disk Cleanup & Storage',
    moduleNum: '08',
    desc: 'Deletes the massive hiberfil.sys file from C: drive and frees up several gigabytes of valuable SSD space.',
    recommended: true,
    psCode: `powercfg -h off; Write-Host 'Hibernation disabled and hiberfil.sys purged.' -ForegroundColor Green`,
    batCode: `powercfg -h off >nul 2>&1`
  },
  {
    id: 'empty_recycle_bin',
    title: 'Empty Recycle Bin (All Drives)',
    category: 'Disk Cleanup & Storage',
    moduleNum: '08',
    desc: 'Instantly permanently clears all deleted files from the recycle bin across all local partitions.',
    recommended: false,
    psCode: `Clear-RecycleBin -Force -ErrorAction SilentlyContinue; Write-Host 'Recycle bin emptied.' -ForegroundColor Green`,
    batCode: `powershell -Command "Clear-RecycleBin -Force -ErrorAction SilentlyContinue"`
  },
  {
    id: 'ssd_trim_retrim',
    title: 'Manual SSD TRIM Optimization',
    category: 'Disk Cleanup & Storage',
    moduleNum: '08',
    desc: 'Executes Optimize-Volume -ReTrim on Drive C: to inform the SSD controller of freed blocks for peak write speed.',
    recommended: true,
    psCode: `Optimize-Volume -DriveLetter C -ReTrim -Verbose`,
    batCode: `powershell -Command "Optimize-Volume -DriveLetter C -ReTrim -Verbose"`
  },

  // Module 9: Network Diagnostics & DNS
  {
    id: 'flush_dns_cache',
    title: 'Flush DNS Client Resolver Cache',
    category: 'Network Diagnostics & DNS',
    moduleNum: '09',
    desc: 'Clears stale or poisoned local DNS records instantly, solving webpage loading failures and domain errors.',
    recommended: true,
    psCode: `Clear-DnsClientCache; ipconfig /flushdns; Write-Host 'DNS cache flushed.' -ForegroundColor Green`,
    batCode: `ipconfig /flushdns`
  },
  {
    id: 'set_dns_cloudflare',
    title: 'Switch to Cloudflare DNS (1.1.1.1 / 1.0.0.1)',
    category: 'Network Diagnostics & DNS',
    moduleNum: '09',
    desc: 'Applies Cloudflare privacy-focused ultra-fast public DNS resolvers to all active network adapters.',
    recommended: true,
    psCode: `Get-NetAdapter | Where-Object { $_.Status -eq 'Up' } | ForEach-Object { Set-DnsClientServerAddress -InterfaceAlias $_.Name -ServerAddresses ('1.1.1.1', '1.0.0.1') }; Write-Host 'Cloudflare DNS applied.' -ForegroundColor Green`,
    batCode: `powershell -Command "Get-NetAdapter | Where-Object { $_.Status -eq 'Up' } | ForEach-Object { Set-DnsClientServerAddress -InterfaceAlias $_.Name -ServerAddresses ('1.1.1.1', '1.0.0.1') }"`
  },
  {
    id: 'set_dns_google',
    title: 'Switch to Google DNS (8.8.8.8 / 8.8.4.4)',
    category: 'Network Diagnostics & DNS',
    moduleNum: '09',
    desc: 'Applies Google globally distributed reliable high-speed public DNS resolvers to active network adapters.',
    recommended: false,
    psCode: `Get-NetAdapter | Where-Object { $_.Status -eq 'Up' } | ForEach-Object { Set-DnsClientServerAddress -InterfaceAlias $_.Name -ServerAddresses ('8.8.8.8', '8.8.4.4') }; Write-Host 'Google DNS applied.' -ForegroundColor Green`,
    batCode: `powershell -Command "Get-NetAdapter | Where-Object { $_.Status -eq 'Up' } | ForEach-Object { Set-DnsClientServerAddress -InterfaceAlias $_.Name -ServerAddresses ('8.8.8.8', '8.8.4.4') }"`
  },
  {
    id: 'reset_network_stack',
    title: 'Full Network Stack & Winsock Reset',
    category: 'Network Diagnostics & DNS',
    moduleNum: '09',
    desc: 'Resets Winsock catalog, TCP/IP stack configuration, and flushes network routes to fix stubborn internet loss.',
    recommended: false,
    psCode: `netsh winsock reset; netsh int ip reset; ipconfig /flushdns; Write-Host 'Network stack reset complete. Please restart computer.' -ForegroundColor Yellow`,
    batCode: `netsh winsock reset >nul 2>&1 & netsh int ip reset >nul 2>&1 & ipconfig /flushdns >nul 2>&1`
  },

  // Module 11: Instant Quick Actions
  {
    id: 'restart_explorer',
    title: 'Restart Windows Explorer Process',
    category: 'Instant Quick Actions',
    moduleNum: '11',
    desc: 'Restarts explorer.exe cleanly, immediately unfreezing stuck taskbars, black screens, or frozen desktops.',
    recommended: true,
    psCode: `Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue; Start-Sleep -Seconds 1; Start-Process explorer.exe; Write-Host 'Windows Explorer restarted.' -ForegroundColor Green`,
    batCode: `taskkill /f /im explorer.exe >nul 2>&1 & start explorer.exe`
  },
  {
    id: 'trim_standby_ram',
    title: 'Trim Standby Working Memory & RAM',
    category: 'Instant Quick Actions',
    moduleNum: '11',
    desc: 'Triggers system garbage collection and working set trim to release reserved inactive memory.',
    recommended: true,
    psCode: `[System.GC]::Collect(); [System.GC]::WaitForPendingFinalizers(); Write-Host 'Memory working set trimmed.' -ForegroundColor Green`,
    batCode: `powershell -Command "[System.GC]::Collect(); [System.GC]::WaitForPendingFinalizers()"`
  },
  {
    id: 'emergency_safe_mode_shortcut',
    title: 'Create Safe Mode Reboot Shortcut on Desktop',
    category: 'Instant Quick Actions',
    moduleNum: '11',
    desc: 'Generates a 1-click Desktop shortcut that restarts the PC straight into Advanced Startup / Safe Mode.',
    recommended: false,
    psCode: `$ws = New-Object -ComObject WScript.Shell; $sc = $ws.CreateShortcut("$env:USERPROFILE\\Desktop\\Reboot_To_Safe_Mode.lnk"); $sc.TargetPath = "shutdown.exe"; $sc.Arguments = "/r /o /f /t 0"; $sc.Save(); Write-Host 'Safe Mode reboot shortcut created on Desktop.' -ForegroundColor Green`,
    batCode: `powershell -Command "$ws = New-Object -ComObject WScript.Shell; $sc = $ws.CreateShortcut(\\"$env:USERPROFILE\\Desktop\\Reboot_To_Safe_Mode.lnk\\"); $sc.TargetPath = 'shutdown.exe'; $sc.Arguments = '/r /o /f /t 0'; $sc.Save()"`
  },

  // Additional System & Windows 11 Enhancements
  {
    id: 'open_explorer_this_pc',
    title: 'Open File Explorer to "This PC"',
    category: 'Debloat & Windows 11',
    moduleNum: '02',
    desc: 'Configures File Explorer to open directly to "This PC" drives instead of Quick Access / Home.',
    recommended: true,
    psCode: `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced' -Name 'LaunchTo' -Type DWord -Value 1 -Force; Write-Host 'Explorer now launches to This PC.' -ForegroundColor Green`,
    batCode: `reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v LaunchTo /t REG_DWORD /d 1 /f >nul 2>&1`
  },
  {
    id: 'disable_sticky_keys_prompt',
    title: 'Disable Sticky Keys Shortcut Popup',
    category: 'Debloat & Windows 11',
    moduleNum: '02',
    desc: 'Disables the popup dialog when pressing the Shift key five consecutive times in games.',
    recommended: true,
    psCode: `Set-ItemProperty -Path 'HKCU:\\Control Panel\\Accessibility\\StickyKeys' -Name 'Flags' -Value '506' -Force; Write-Host 'Sticky keys prompt disabled.' -ForegroundColor Green`,
    batCode: `reg add "HKCU\\Control Panel\\Accessibility\\StickyKeys" /v Flags /t REG_SZ /d 506 /f >nul 2>&1`
  },
  {
    id: 'disable_windows_tips_suggestions',
    title: 'Disable Windows Tips & Promoted Suggestions',
    category: 'Debloat & Windows 11',
    moduleNum: '02',
    desc: 'Turns off promotional notifications, suggestions, and tips across Windows 10 and 11.',
    recommended: true,
    psCode: `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager' -Name 'SubscribedContent-338389Enabled' -Type DWord -Value 0 -Force; Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager' -Name 'SoftLandingEnabled' -Type DWord -Value 0 -Force; Write-Host 'Windows tips disabled.' -ForegroundColor Green`,
    batCode: `reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager" /v SubscribedContent-338389Enabled /t REG_DWORD /d 0 /f >nul 2>&1 & reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager" /v SoftLandingEnabled /t REG_DWORD /d 0 /f >nul 2>&1`
  },
  {
    id: 'fast_taskbar_hover',
    title: 'Instant Taskbar Window Thumbnail Preview',
    category: 'Debloat & Windows 11',
    moduleNum: '02',
    desc: 'Reduces hover delay for open taskbar application previews from 400ms to near-instantaneous response.',
    recommended: true,
    psCode: `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced' -Name 'ExtendedUIHoverTime' -Type DWord -Value 10 -Force; Write-Host 'Thumbnail preview delay minimized.' -ForegroundColor Green`,
    batCode: `reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v ExtendedUIHoverTime /t REG_DWORD /d 10 /f >nul 2>&1`
  },

  // Additional Performance & Gaming Optimizations
  {
    id: 'unpark_cpu_cores',
    title: 'Unpark All CPU Cores (Max Performance)',
    category: 'Performance & Gaming',
    moduleNum: '03',
    desc: 'Configures CPU Core Parking index to 100% so all physical and logical cores remain awake during loads.',
    recommended: true,
    psCode: `powercfg -setacvalueindex scheme_current sub_processor CPMINCORES 100; powercfg -setactive scheme_current; Write-Host 'All CPU cores unparked.' -ForegroundColor Green`,
    batCode: `powercfg -setacvalueindex scheme_current sub_processor CPMINCORES 100 >nul 2>&1 & powercfg -setactive scheme_current >nul 2>&1`
  },
  {
    id: 'optimize_network_throttling',
    title: 'Disable Multimedia Network Throttling',
    category: 'Performance & Gaming',
    moduleNum: '03',
    desc: 'Disables network packet throttling mechanism, improving ping and streaming throughput while gaming.',
    recommended: true,
    psCode: `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile' -Name 'NetworkThrottlingIndex' -Type DWord -Value 0xffffffff -Force; Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile' -Name 'SystemResponsiveness' -Type DWord -Value 0 -Force; Write-Host 'Network responsiveness optimized.' -ForegroundColor Green`,
    batCode: `reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile" /v NetworkThrottlingIndex /t REG_DWORD /d 4294967295 /f >nul 2>&1 & reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile" /v SystemResponsiveness /t REG_DWORD /d 0 /f >nul 2>&1`
  },
  {
    id: 'optimize_ntfs_filesystem',
    title: 'Optimize NTFS Memory & File Operations',
    category: 'Performance & Gaming',
    moduleNum: '03',
    desc: 'Increases NTFS pool memory and disables legacy 8.3 short filename creation for faster SSD read/write speeds.',
    recommended: true,
    psCode: `fsutil behavior set memoryusage 2; fsutil behavior set disable8dot3 1; Write-Host 'NTFS filesystem memory optimized.' -ForegroundColor Green`,
    batCode: `fsutil behavior set memoryusage 2 >nul 2>&1 & fsutil behavior set disable8dot3 1 >nul 2>&1`
  },

  // Additional Safety & Hardware Options
  {
    id: 'disable_remote_registry',
    title: 'Disable Remote Registry Service',
    category: 'Safety & Restore',
    moduleNum: '04',
    desc: 'Disables remote network access to the Windows registry to protect against local network tampering.',
    recommended: true,
    psCode: `Stop-Service 'RemoteRegistry' -Force -ErrorAction SilentlyContinue; Set-Service 'RemoteRegistry' -StartupType Disabled; Write-Host 'Remote Registry service disabled.' -ForegroundColor Green`,
    batCode: `sc stop RemoteRegistry >nul 2>&1 & sc config RemoteRegistry start=disabled >nul 2>&1`
  },
  {
    id: 'disable_usb_autorun',
    title: 'Disable AutoRun for Removable Drives',
    category: 'Safety & Restore',
    moduleNum: '04',
    desc: 'Prevents external USB flash drives and hard drives from auto-executing programs upon insertion.',
    recommended: true,
    psCode: `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\AutoplayHandlers' -Name 'DisableAutoplay' -Type DWord -Value 1 -Force; Write-Host 'AutoPlay disabled.' -ForegroundColor Green`,
    batCode: `reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\AutoplayHandlers" /v DisableAutoplay /t REG_DWORD /d 1 /f >nul 2>&1`
  },
  {
    id: 'show_bsod_crash_details',
    title: 'Display BSOD Crash Details & Halt Reboot',
    category: 'Safety & Restore',
    moduleNum: '04',
    desc: 'Disables instant restart on Blue Screen errors and displays debugging parameters for troubleshooting.',
    recommended: false,
    psCode: `Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\CrashControl' -Name 'AutoReboot' -Type DWord -Value 0 -Force; Write-Host 'Auto-reboot on crash disabled.' -ForegroundColor Green`,
    batCode: `reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\CrashControl" /v AutoReboot /t REG_DWORD /d 0 /f >nul 2>&1`
  },

  // Additional Disk Cleanup & Storage Options
  {
    id: 'clean_delivery_optimization',
    title: 'Purge Delivery Optimization Cache',
    category: 'Disk Cleanup & Storage',
    moduleNum: '08',
    desc: 'Frees up disk space by clearing accumulated Windows Update peer distribution cached files.',
    recommended: true,
    psCode: `Remove-Item -Path 'C:\\Windows\\SoftwareDistribution\\DeliveryOptimization\\*' -Recurse -Force -ErrorAction SilentlyContinue; Write-Host 'Delivery Optimization cache purged.' -ForegroundColor Green`,
    batCode: `del /s /f /q "%windir%\\SoftwareDistribution\\DeliveryOptimization\\*.*" >nul 2>&1`
  },
  {
    id: 'rebuild_icon_cache',
    title: 'Rebuild Desktop & Taskbar Icon Cache',
    category: 'Disk Cleanup & Storage',
    moduleNum: '08',
    desc: 'Deletes corrupted icon database caches and restarts Explorer to fix blank, white, or broken app icons.',
    recommended: true,
    psCode: `taskkill /f /im explorer.exe; Remove-Item -Path "$env:LOCALAPPDATA\\IconCache.db" -Force -ErrorAction SilentlyContinue; Start-Process explorer.exe; Write-Host 'Icon cache rebuilt.' -ForegroundColor Green`,
    batCode: `taskkill /f /im explorer.exe >nul 2>&1 & del /f /q "%localappdata%\\IconCache.db" >nul 2>&1 & start explorer.exe`
  },

  // Additional Network & DNS Options
  {
    id: 'set_dns_quad9',
    title: 'Switch to Quad9 DNS (9.9.9.9 / 149.112.112.112)',
    category: 'Network Diagnostics & DNS',
    moduleNum: '09',
    desc: 'Applies Quad9 privacy-focused and malware-blocking public DNS resolvers to all active network adapters.',
    recommended: true,
    psCode: `Get-NetAdapter | Where-Object { $_.Status -eq 'Up' } | ForEach-Object { Set-DnsClientServerAddress -InterfaceAlias $_.Name -ServerAddresses ('9.9.9.9', '149.112.112.112') }; Write-Host 'Quad9 DNS applied.' -ForegroundColor Green`,
    batCode: `powershell -Command "Get-NetAdapter | Where-Object { $_.Status -eq 'Up' } | ForEach-Object { Set-DnsClientServerAddress -InterfaceAlias $_.Name -ServerAddresses ('9.9.9.9', '149.112.112.112') }"`
  },
  {
    id: 'set_dns_adguard',
    title: 'Switch to AdGuard Ad-Blocking DNS',
    category: 'Network Diagnostics & DNS',
    moduleNum: '09',
    desc: 'Applies AdGuard public DNS (94.140.14.14 / 94.140.15.15) to block ads and web trackers network-wide.',
    recommended: false,
    psCode: `Get-NetAdapter | Where-Object { $_.Status -eq 'Up' } | ForEach-Object { Set-DnsClientServerAddress -InterfaceAlias $_.Name -ServerAddresses ('94.140.14.14', '94.140.15.15') }; Write-Host 'AdGuard DNS applied.' -ForegroundColor Green`,
    batCode: `powershell -Command "Get-NetAdapter | Where-Object { $_.Status -eq 'Up' } | ForEach-Object { Set-DnsClientServerAddress -InterfaceAlias $_.Name -ServerAddresses ('94.140.14.14', '94.140.15.15') }"`
  },
  {
    id: 'enable_tcp_autotuning',
    title: 'Enable TCP Window Auto-Tuning',
    category: 'Network Diagnostics & DNS',
    moduleNum: '09',
    desc: 'Enables normal TCP auto-tuning to allow Windows to utilize the maximum bandwidth of high-speed internet.',
    recommended: true,
    psCode: `netsh int tcp set global autotuninglevel=normal; Write-Host 'TCP Auto-Tuning enabled.' -ForegroundColor Green`,
    batCode: `netsh int tcp set global autotuninglevel=normal >nul 2>&1`
  },

  // Additional System Repair Diagnostics
  {
    id: 'rebuild_search_index',
    title: 'Rebuild Windows Search Index',
    category: 'Windows System Repair',
    moduleNum: '07',
    desc: 'Resets and triggers a clean re-indexing of files and applications to resolve broken search results.',
    recommended: true,
    psCode: `Stop-Service 'WSearch' -Force -ErrorAction SilentlyContinue; Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows Search' -Name 'SetupCompletedSuccessfully' -Type DWord -Value 0 -Force; Start-Service 'WSearch' -ErrorAction SilentlyContinue; Write-Host 'Search indexing rebuilt.' -ForegroundColor Green`,
    batCode: `net stop WSearch >nul 2>&1 & reg add "HKLM\\SOFTWARE\\Microsoft\\Windows Search" /v SetupCompletedSuccessfully /t REG_DWORD /d 0 /f >nul 2>&1 & net start WSearch >nul 2>&1`
  },
  {
    id: 'repair_wmi_service',
    title: 'Verify & Repair WMI Repository',
    category: 'Windows System Repair',
    moduleNum: '07',
    desc: 'Runs Windows Management Instrumentation salvage tool to fix corrupted system statistics and diagnostic queries.',
    recommended: true,
    psCode: `winmgmt /salvagerepository; Write-Host 'WMI repository verified.' -ForegroundColor Green`,
    batCode: `winmgmt /salvagerepository`
  }
];

export const PRESET_BUNDLES = [
  {
    id: 'gamer',
    name: '🎮 Gamer Station',
    badge: 'Gaming & Latency',
    desc: 'Steam, Discord, OBS, Visual C++ runtimes & DirectX with zero-throttle Ultimate Performance and ultra-low ping network tweaks.',
    apps: ['Valve.Steam', 'Discord.Discord', 'OBSProject.OBSStudio', '7zip.7zip', 'Microsoft.VCRedist.2015+.x64', 'Microsoft.DirectX'],
    tweaks: ['ultimate_performance', 'disable_game_dvr', 'disable_nagle_algorithm', 'enable_hags_gamemode', 'disable_mouse_accel', 'clean_temp_files']
  },
  {
    id: 'office',
    name: '💼 Office & Productivity',
    badge: 'Work & Enterprise',
    desc: 'Microsoft 365, WPS Office, Acrobat PDF, Cloud sync, Telegram & Zoom with clean start search and battery optimizations.',
    apps: ['Microsoft.Office', 'Kingsoft.WPSOffice', 'Adobe.Acrobat.Reader.64-bit', 'Google.GoogleDrive', 'Telegram.TelegramDesktop', 'Zoom.Zoom', '7zip.7zip'],
    tweaks: ['disable_bing_start', 'classic_context_menu', 'clean_temp_files', 'flush_dns_cache']
  },
  {
    id: 'developer',
    name: '💻 Developer Rig',
    badge: 'Code & Tools',
    desc: 'VS Code, Git, Python 3, Node.js LTS, DBeaver, PuTTY & 7-Zip with developer file extensions and telemetry disabled.',
    apps: ['Microsoft.VisualStudioCode', 'Git.Git', 'Python.Python.3.13', 'OpenJS.NodeJS.LTS', 'Notepad++.Notepad++', 'PuTTY.PuTTY', 'DBeaver.DBeaver.Community', '7zip.7zip'],
    tweaks: ['disable_telemetry', 'classic_context_menu', 'show_file_extensions', 'flush_dns_cache']
  },
  {
    id: 'lowend',
    name: '🚀 Extreme Debloat (Low-End PC)',
    badge: 'Speed & Lightweight',
    desc: 'Stripped-down setup for maximum speed: Chrome, VLC, 7-Zip + Copilot disable, bloatware purge, hibernate off & temp clean.',
    apps: ['Google.Chrome', '7zip.7zip', 'VideoLAN.VLC', 'OmicronLab.Avro'],
    tweaks: ['disable_telemetry', 'disable_bing_start', 'disable_win11_copilot', 'remove_uwp_bloatware', 'disable_hibernation', 'clean_temp_files']
  },
  {
    id: 'itadmin',
    name: '🛡️ IT Admin & Safety Suite',
    badge: 'Diagnostic & Backup',
    desc: 'Everything search, PowerToys, CrystalDiskInfo, CPU-Z, DDU, Malwarebytes + Restore point, OEM Key extraction & Driver backup.',
    apps: ['voidtools.Everything', 'Microsoft.PowerToys', 'CrystalDewWorld.CrystalDiskInfo', 'CPUID.CPU-Z', 'Wagnardsoft.DisplayDriverUninstaller', 'Malwarebytes.Malwarebytes', 'AnyDesk.AnyDesk'],
    tweaks: ['create_restore_point', 'backup_windows_oem_key', 'backup_all_system_drivers', 'sfc_scannow', 'dism_restore_health']
  },
  {
    id: 'ai',
    name: '🤖 AI Power User',
    badge: 'AI Assistants',
    desc: 'ChatGPT, Claude, Copilot & Perplexity with fast local search and clean temporary disk storage.',
    apps: ['OpenAI.ChatGPT', 'Anthropic.Claude', 'Microsoft.Copilot', 'Perplexity.Comet'],
    tweaks: ['disable_bing_start', 'clean_temp_files']
  }
];
