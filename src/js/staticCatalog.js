// Static frontend copy of server/catalog.ts for the frontend-only demo build.
// Source of truth remains server/catalog.ts — keep in sync when the backend ships.
export const TIER_ORDER = {"standard":1,"pro":2,"ultimate":3};
export const SERVER_PROVIDERS = [
  {
    "id": "alpha-us",
    "name": "Alpha CDN",
    "region": "US-East · Ashburn Edge",
    "latencyMs": 14,
    "capacityLabel": "10 Gbps Direct",
    "protocol": "HLS / LL-DASH",
    "supports4K": true
  },
  {
    "id": "primestream-eu",
    "name": "PrimeStream",
    "region": "EU-Central · Frankfurt",
    "latencyMs": 28,
    "capacityLabel": "Multi-Route Edge",
    "protocol": "CMAF HEVC",
    "supports4K": true
  },
  {
    "id": "bullvault-ap",
    "name": "BullVault Mirror",
    "region": "Asia-Pacific · Tokyo",
    "latencyMs": 36,
    "capacityLabel": "NVMe Edge Cache",
    "protocol": "AV1 / HLS",
    "supports4K": true
  },
  {
    "id": "nexus-latam",
    "name": "Nexus Relay",
    "region": "Global Adaptive Backup",
    "latencyMs": 42,
    "capacityLabel": "Failover Mesh",
    "protocol": "H.264 Adaptive",
    "supports4K": false
  }
];
export const RESOLUTION_OPTIONS = [
  {
    "id": "auto",
    "label": "Auto (Adaptive Bitrate)",
    "shortLabel": "Auto",
    "bitrateMbps": "Adaptive 6–28 Mbps",
    "codec": "HEVC / AV1",
    "minTier": "standard",
    "canvasScale": 1
  },
  {
    "id": "2160p",
    "label": "4K Ultra HD (2160p · HDR10+)",
    "shortLabel": "4K UHD",
    "bitrateMbps": "25.4 Mbps",
    "codec": "HEVC 10-bit",
    "minTier": "pro",
    "canvasScale": 1
  },
  {
    "id": "1080p",
    "label": "Full HD (1080p · High Bitrate)",
    "shortLabel": "1080p",
    "bitrateMbps": "9.8 Mbps",
    "codec": "H.264 High",
    "minTier": "standard",
    "canvasScale": 0.85
  },
  {
    "id": "720p",
    "label": "HD Cinema (720p)",
    "shortLabel": "720p",
    "bitrateMbps": "4.6 Mbps",
    "codec": "H.264 Main",
    "minTier": "standard",
    "canvasScale": 0.65
  },
  {
    "id": "480p",
    "label": "Data Saver (480p)",
    "shortLabel": "480p",
    "bitrateMbps": "1.8 Mbps",
    "codec": "H.264 Baseline",
    "minTier": "standard",
    "canvasScale": 0.45
  }
];
export const SUBSCRIPTION_PLANS = [
  {
    "id": "standard",
    "name": "Standard HD",
    "tagline": "For solo viewers across desktop and mobile",
    "monthlyPrice": 9.99,
    "annualPrice": 95.9,
    "maxResolution": "1080p",
    "maxResolutionLabel": "1080p Full HD",
    "simultaneousStreams": 1,
    "maxOfflineDownloads": 2,
    "audioSpec": "Stereo & 5.1 Surround",
    "features": [
      "Full blackbull.live catalog in 1080p Full HD",
      "1 active stream with cross-platform progress sync",
      "2 offline download slots for travel playback",
      "Access to Alpha CDN & Nexus Relay servers"
    ]
  },
  {
    "id": "pro",
    "name": "BlackBull Pro 4K",
    "tagline": "For cinema enthusiasts wanting 4K UHD & Atmos",
    "monthlyPrice": 16.99,
    "annualPrice": 162.9,
    "maxResolution": "2160p",
    "maxResolutionLabel": "4K UHD + HDR10+",
    "simultaneousStreams": 2,
    "maxOfflineDownloads": 10,
    "audioSpec": "Dolby Atmos Spatial Audio",
    "features": [
      "4K Ultra HD (2160p) HDR10+ & Dolby Atmos unlocked",
      "2 simultaneous streams across TV, mobile, and web",
      "10 offline download slots with smart resolution presets",
      "Priority routing on Alpha CDN, PrimeStream & BullVault"
    ]
  },
  {
    "id": "ultimate",
    "name": "Bull Cinema Ultimate",
    "tagline": "For households & studios demanding zero limits",
    "monthlyPrice": 24.99,
    "annualPrice": 239.9,
    "maxResolution": "2160p",
    "maxResolutionLabel": "4K UHD Master Bitrate",
    "simultaneousStreams": 4,
    "maxOfflineDownloads": null,
    "audioSpec": "Uncompressed Atmos + Studio",
    "features": [
      "4K UHD Master Bitrate (up to 28 Mbps) & Director Cuts",
      "4 simultaneous streams with instant device handoff",
      "Unlimited offline downloads across all synced devices",
      "Dedicated low-latency multi-CDN server failover"
    ]
  }
];
export const MOVIES = [
  {
    "id": "obsidian-protocol",
    "title": "Obsidian Protocol",
    "year": 2026,
    "durationSec": 7920,
    "durationLabel": "2h 12m",
    "maturityRating": "R",
    "genres": [
      "Espionage",
      "Sci-Fi",
      "Thriller"
    ],
    "moodTags": [
      "tense",
      "noir",
      "rain",
      "high-stakes",
      "cerebral"
    ],
    "director": "Nadia Vance",
    "cast": [
      "Idris Vance",
      "Clara Moreau",
      "Kenji Takahashi"
    ],
    "synopsis": "When an orbital cryptography satellite goes dark over Zurich, a disavowed intelligence archivist has eleven hours to extract a rogue cipher before three sovereign networks collapse.",
    "backdropUrl": "/src/assets/images/hero_obsidian_protocol_1796661133331.jpg",
    "posterUrl": "/src/assets/images/hero_obsidian_protocol_1796661133331.jpg",
    "posterPalette": {
      "bgFrom": "#0C1421",
      "bgTo": "#1F0B10",
      "accent": "#E50914",
      "motif": "horizon"
    },
    "isOriginal": true,
    "maxQuality": "4K UHD",
    "audioFormat": "Dolby Atmos",
    "imdbScore": "8.7",
    "downloadSizeGb": 4.8,
    "featuredRank": 1,
    "chapters": [
      {
        "title": "01. Zurich Blackout",
        "startSec": 0
      },
      {
        "title": "02. Rooftop Extraction",
        "startSec": 1380
      },
      {
        "title": "03. The Glass Ledger",
        "startSec": 3420
      },
      {
        "title": "04. Terminal Handshake",
        "startSec": 5900
      }
    ],
    "subtitleCues": [
      {
        "startSec": 2,
        "endSec": 8,
        "text": "ZURICH SECTOR 4 — 02:14 LOCAL TIME"
      },
      {
        "startSec": 9,
        "endSec": 16,
        "text": "\"They did not cut the fiber. They rewrote the sky.\""
      },
      {
        "startSec": 17,
        "endSec": 25,
        "text": "Signal telemetry lock acquired on Alpha Relay."
      },
      {
        "startSec": 26,
        "endSec": 35,
        "text": "\"Keep the channel open. Twelve minutes until orbital sweep.\""
      }
    ]
  },
  {
    "id": "crimson-velvet",
    "title": "Crimson Velvet",
    "year": 2025,
    "durationSec": 7080,
    "durationLabel": "1h 58m",
    "maturityRating": "R",
    "genres": [
      "Crime",
      "Neo-Noir",
      "Mystery"
    ],
    "moodTags": [
      "moody",
      "detective",
      "neon",
      "rain",
      "slow-burn"
    ],
    "director": "Tomas Lindqvist",
    "cast": [
      "Arthur Solis",
      "Lin Wei",
      "Helena Rourke"
    ],
    "synopsis": "Two homicide detectives trapped in a 48-hour coastal fog uncover a century-old smuggling ledger beneath a shuttered neon hotel.",
    "posterUrl": "/src/assets/images/poster_crimson_velvet_1796661134293.jpg",
    "posterPalette": {
      "bgFrom": "#23080D",
      "bgTo": "#0A0D14",
      "accent": "#E50914",
      "motif": "grid"
    },
    "isOriginal": true,
    "maxQuality": "4K UHD",
    "audioFormat": "Dolby Atmos",
    "imdbScore": "8.4",
    "downloadSizeGb": 3.9,
    "featuredRank": 2,
    "chapters": [
      {
        "title": "01. Neon Rain",
        "startSec": 0
      },
      {
        "title": "02. Room 409",
        "startSec": 1620
      },
      {
        "title": "03. Harbor Testimony",
        "startSec": 4100
      }
    ],
    "subtitleCues": [
      {
        "startSec": 2,
        "endSec": 8,
        "text": "HARBOR PRECINCT — 23:40"
      },
      {
        "startSec": 9,
        "endSec": 17,
        "text": "\"Nobody checks into the Red Lantern twice without a shadow.\""
      },
      {
        "startSec": 18,
        "endSec": 26,
        "text": "Footsteps echo across the wet asphalt."
      }
    ]
  },
  {
    "id": "orbital-horizon",
    "title": "Orbital Horizon",
    "year": 2026,
    "durationSec": 8760,
    "durationLabel": "2h 26m",
    "maturityRating": "PG-13",
    "genres": [
      "Sci-Fi",
      "Adventure",
      "Drama"
    ],
    "moodTags": [
      "epic",
      "space",
      "visual",
      "cerebral",
      "imax"
    ],
    "director": "Elena Rostova",
    "cast": [
      "Maya Lin",
      "Soren Lind",
      "David Okafor"
    ],
    "synopsis": "Stationed aboard an aging deep-space relay orbiting a ringed super-Earth, Commander Maya Lin discovers a resonant signal buried inside the planet’s eclipse shadow.",
    "posterUrl": "/src/assets/images/poster_orbital_horizon_1796661134510.jpg",
    "posterPalette": {
      "bgFrom": "#091526",
      "bgTo": "#16111D",
      "accent": "#00A8E1",
      "motif": "eclipse"
    },
    "isOriginal": true,
    "maxQuality": "4K UHD",
    "audioFormat": "Dolby Atmos",
    "imdbScore": "8.9",
    "downloadSizeGb": 5.6,
    "featuredRank": 3,
    "chapters": [
      {
        "title": "01. Lagrange Point",
        "startSec": 0
      },
      {
        "title": "02. Ring Shadow",
        "startSec": 2200
      },
      {
        "title": "03. Apogee Burn",
        "startSec": 5400
      }
    ],
    "subtitleCues": [
      {
        "startSec": 2,
        "endSec": 8,
        "text": "OBSERVATION DECK — ORBITAL DAY 412"
      },
      {
        "startSec": 9,
        "endSec": 17,
        "text": "\"That eclipse should not be casting thermal harmonics.\""
      },
      {
        "startSec": 18,
        "endSec": 26,
        "text": "Telemetry ping confirmed at 1420 MHz."
      }
    ]
  },
  {
    "id": "monsoon-syndicate",
    "title": "Monsoon Syndicate",
    "year": 2025,
    "durationSec": 6840,
    "durationLabel": "1h 54m",
    "maturityRating": "R",
    "genres": [
      "Action",
      "Crime",
      "Thriller"
    ],
    "moodTags": [
      "fast",
      "adrenaline",
      "night",
      "heist",
      "neon"
    ],
    "director": "Ryohei Sato",
    "cast": [
      "Kenji Sato",
      "Arjun Mehta",
      "Sora Kim"
    ],
    "synopsis": "Through the flooded alleys of a typhoon-locked megacity, a precision getaway driver is forced into one final midnight courier run against four rival syndicates.",
    "posterUrl": "/src/assets/images/poster_monsoon_syndicate_1796661134382.jpg",
    "posterPalette": {
      "bgFrom": "#0A1929",
      "bgTo": "#24140B",
      "accent": "#00A8E1",
      "motif": "wave"
    },
    "isOriginal": false,
    "maxQuality": "4K UHD",
    "audioFormat": "Dolby Atmos",
    "imdbScore": "8.1",
    "downloadSizeGb": 4.1,
    "featuredRank": 4,
    "chapters": [
      {
        "title": "01. Storm Warning",
        "startSec": 0
      },
      {
        "title": "02. Shinjuku Drift",
        "startSec": 1850
      },
      {
        "title": "03. Pier Nine",
        "startSec": 4600
      }
    ],
    "subtitleCues": [
      {
        "startSec": 2,
        "endSec": 8,
        "text": "TYPHOON ALERT LEVEL 4"
      },
      {
        "startSec": 9,
        "endSec": 17,
        "text": "\"Three minutes to the viaduct. No headlights.\""
      },
      {
        "startSec": 18,
        "endSec": 26,
        "text": "Twin-turbo boost climbs through flooded asphalt."
      }
    ]
  },
  {
    "id": "emerald-archive",
    "title": "The Emerald Archive",
    "year": 2024,
    "durationSec": 7500,
    "durationLabel": "2h 05m",
    "maturityRating": "PG-13",
    "genres": [
      "Mystery",
      "Drama",
      "Historical"
    ],
    "moodTags": [
      "atmospheric",
      "cerebral",
      "period",
      "mystery"
    ],
    "director": "Claire Beaumont",
    "cast": [
      "Saoirse Byrne",
      "Julian Sterling",
      "Alistair Finch"
    ],
    "synopsis": "In 1894 Edinburgh, a royal archivist deciphers a hidden astronomical clock inside a vaulted stone library—unlocking a political conspiracy spanning three empires.",
    "posterUrl": "/src/assets/images/poster_emerald_archive_1796661135014.jpg",
    "posterPalette": {
      "bgFrom": "#0A1E1B",
      "bgTo": "#16110B",
      "accent": "#10B981",
      "motif": "aperture"
    },
    "isOriginal": true,
    "maxQuality": "4K UHD",
    "audioFormat": "5.1 Surround",
    "imdbScore": "8.3",
    "downloadSizeGb": 3.7,
    "featuredRank": 5,
    "chapters": [
      {
        "title": "01. The Locked Wing",
        "startSec": 0
      },
      {
        "title": "02. Brass Astrolabe",
        "startSec": 2100
      },
      {
        "title": "03. Equinox",
        "startSec": 4950
      }
    ],
    "subtitleCues": [
      {
        "startSec": 2,
        "endSec": 8,
        "text": "EDINBURGH ROYAL ARCHIVE — AUTUMN 1894"
      },
      {
        "startSec": 9,
        "endSec": 17,
        "text": "\"The folio was never lost. It was walled inside the meridian.\""
      }
    ]
  },
  {
    "id": "nordic-silence",
    "title": "Nordic Silence",
    "year": 2025,
    "durationSec": 6540,
    "durationLabel": "1h 49m",
    "maturityRating": "R",
    "genres": [
      "Thriller",
      "Mystery",
      "Drama"
    ],
    "moodTags": [
      "cold",
      "minimalist",
      "psychological",
      "tense"
    ],
    "director": "Henrik Lind",
    "cast": [
      "Ingrid Solberg",
      "Mads Vestergaard",
      "Astrid Holm"
    ],
    "synopsis": "A forensic acoustician retreats to an isolated fjord cabin to clean corrupted black-box audio, only to hear her own voice buried beneath the glacial static.",
    "posterUrl": "/src/assets/images/poster_nordic_silence_1796661135762.jpg",
    "posterPalette": {
      "bgFrom": "#0B1622",
      "bgTo": "#131A24",
      "accent": "#00A8E1",
      "motif": "crest"
    },
    "isOriginal": true,
    "maxQuality": "4K UHD",
    "audioFormat": "Dolby Atmos",
    "imdbScore": "8.2",
    "downloadSizeGb": 3.4,
    "featuredRank": 6,
    "chapters": [
      {
        "title": "01. Black Ice",
        "startSec": 0
      },
      {
        "title": "02. Frequency 19",
        "startSec": 1920
      },
      {
        "title": "03. Whiteout",
        "startSec": 4400
      }
    ],
    "subtitleCues": [
      {
        "startSec": 2,
        "endSec": 8,
        "text": "LOFOTEN FJORD — -14°C"
      },
      {
        "startSec": 9,
        "endSec": 17,
        "text": "\"Isolate channel three. Remove the wind floor.\""
      }
    ]
  },
  {
    "id": "iron-meridian",
    "title": "Iron Meridian",
    "year": 2024,
    "durationSec": 7380,
    "durationLabel": "2h 03m",
    "maturityRating": "PG-13",
    "genres": [
      "Action",
      "Espionage",
      "Drama"
    ],
    "moodTags": [
      "tense",
      "train",
      "cold-war",
      "tactical"
    ],
    "director": "Marcus Thorne",
    "cast": [
      "Daniel Kalu",
      "Eva Lindholm",
      "Viktor Kroll"
    ],
    "synopsis": "Aboard a snowbound transcontinental express, two rival couriers discover their diplomatic briefcases contain matching halves of the same detonation key.",
    "posterPalette": {
      "bgFrom": "#1B1410",
      "bgTo": "#0A0D14",
      "accent": "#E50914",
      "motif": "tower"
    },
    "isOriginal": false,
    "maxQuality": "4K UHD",
    "audioFormat": "5.1 Surround",
    "imdbScore": "7.9",
    "downloadSizeGb": 3.8,
    "chapters": [
      {
        "title": "01. Carriage 7",
        "startSec": 0
      },
      {
        "title": "02. Alpine Tunnel",
        "startSec": 2400
      }
    ],
    "subtitleCues": [
      {
        "startSec": 2,
        "endSec": 8,
        "text": "TRANS-ALPINE EXPRESS — CARRIAGE 07"
      },
      {
        "startSec": 9,
        "endSec": 16,
        "text": "\"If the train slows below forty, the seal triggers.\""
      }
    ]
  },
  {
    "id": "velvet-frequency",
    "title": "Velvet Frequency",
    "year": 2025,
    "durationSec": 6180,
    "durationLabel": "1h 43m",
    "maturityRating": "PG-13",
    "genres": [
      "Drama",
      "Mystery",
      "Sci-Fi"
    ],
    "moodTags": [
      "synth",
      "midnight",
      "atmospheric",
      "music"
    ],
    "director": "Devon Sterling",
    "cast": [
      "Zoe Park",
      "Mateo Cruz",
      "Nora Flynn"
    ],
    "synopsis": "A pirate late-night radio host in Montreal begins receiving calls from listeners describing tomorrow’s headlines down to the second.",
    "posterPalette": {
      "bgFrom": "#160C24",
      "bgTo": "#090C14",
      "accent": "#00A8E1",
      "motif": "wave"
    },
    "isOriginal": true,
    "maxQuality": "4K UHD",
    "audioFormat": "Dolby Atmos",
    "imdbScore": "8.0",
    "downloadSizeGb": 3.2,
    "chapters": [
      {
        "title": "01. Midnight Broadcast",
        "startSec": 0
      },
      {
        "title": "02. Dead Air",
        "startSec": 2100
      }
    ],
    "subtitleCues": [
      {
        "startSec": 2,
        "endSec": 8,
        "text": "98.7 FM — STUDIO B"
      },
      {
        "startSec": 9,
        "endSec": 16,
        "text": "\"Caller on line two, you are live across the river.\""
      }
    ]
  },
  {
    "id": "apex-zero",
    "title": "Apex Zero",
    "year": 2026,
    "durationSec": 7680,
    "durationLabel": "2h 08m",
    "maturityRating": "PG-13",
    "genres": [
      "Action",
      "Drama"
    ],
    "moodTags": [
      "motorsport",
      "fast",
      "adrenaline",
      "rivalry"
    ],
    "director": "Luca Moretti",
    "cast": [
      "Matteo Rossi",
      "Liam Vance",
      "Chloe Bennett"
    ],
    "synopsis": "After a career-ending crash at Silverstone, an aerodynamicist engineers a radical active-chassis prototype to challenge the factory racing monopoly at Le Mans.",
    "posterPalette": {
      "bgFrom": "#240909",
      "bgTo": "#0D1017",
      "accent": "#E50914",
      "motif": "prism"
    },
    "isOriginal": true,
    "maxQuality": "4K UHD",
    "audioFormat": "Dolby Atmos",
    "imdbScore": "8.5",
    "downloadSizeGb": 4.5,
    "chapters": [
      {
        "title": "01. Wind Tunnel",
        "startSec": 0
      },
      {
        "title": "02. Night Stint",
        "startSec": 3200
      }
    ],
    "subtitleCues": [
      {
        "startSec": 2,
        "endSec": 8,
        "text": "CIRCUIT DE LA SARTHE — 03:12 AM"
      },
      {
        "startSec": 9,
        "endSec": 16,
        "text": "\"Aero balance is razor-thin. Hold the kerb through Porsche Curves.\""
      }
    ]
  },
  {
    "id": "solaris-vault",
    "title": "Solaris Vault",
    "year": 2024,
    "durationSec": 6900,
    "durationLabel": "1h 55m",
    "maturityRating": "R",
    "genres": [
      "Crime",
      "Thriller",
      "Sci-Fi"
    ],
    "moodTags": [
      "heist",
      "tense",
      "high-tech",
      "desert"
    ],
    "director": "Samir Patel",
    "cast": [
      "Rami Malek",
      "Tessa Reed",
      "Omar Sharif Jr"
    ],
    "synopsis": "Six specialists attempt a zero-power analog heist inside a geothermal data bunker buried two kilometers beneath the Atacama desert.",
    "posterPalette": {
      "bgFrom": "#1C1308",
      "bgTo": "#090D16",
      "accent": "#F59E0B",
      "motif": "grid"
    },
    "isOriginal": false,
    "maxQuality": "1080p HD",
    "audioFormat": "5.1 Surround",
    "imdbScore": "7.8",
    "downloadSizeGb": 2.9,
    "chapters": [
      {
        "title": "01. Salt Flat",
        "startSec": 0
      },
      {
        "title": "02. Thermal Shaft",
        "startSec": 2500
      }
    ],
    "subtitleCues": [
      {
        "startSec": 2,
        "endSec": 8,
        "text": "ATACAMA SECTOR 9 — DEPTH 1,800M"
      },
      {
        "startSec": 9,
        "endSec": 16,
        "text": "\"Analog timers only. One spark triggers the halon seal.\""
      }
    ]
  },
  {
    "id": "glass-cathedral",
    "title": "Glass Cathedral",
    "year": 2023,
    "durationSec": 7260,
    "durationLabel": "2h 01m",
    "maturityRating": "PG-13",
    "genres": [
      "Drama",
      "Mystery"
    ],
    "moodTags": [
      "architecture",
      "emotional",
      "art",
      "slow-burn"
    ],
    "director": "Isabelle Moreau",
    "cast": [
      "Lea Laurent",
      "Julian Brooks",
      "Hannah Chen"
    ],
    "synopsis": "During the restoration of a modernist glass conservatory in Vienna, an architectural historian discovers blueprints pointing to a vanished postwar atelier.",
    "posterPalette": {
      "bgFrom": "#0E1B24",
      "bgTo": "#161822",
      "accent": "#00A8E1",
      "motif": "aperture"
    },
    "isOriginal": false,
    "maxQuality": "1080p HD",
    "audioFormat": "Stereo PCM",
    "imdbScore": "8.1",
    "downloadSizeGb": 2.6,
    "chapters": [
      {
        "title": "01. North Nave",
        "startSec": 0
      },
      {
        "title": "02. Blueprint 14",
        "startSec": 2900
      }
    ],
    "subtitleCues": [
      {
        "startSec": 2,
        "endSec": 8,
        "text": "VIENNA CONSERVATORY — WINTER"
      },
      {
        "startSec": 9,
        "endSec": 16,
        "text": "\"Notice how the iron ribs converge on the blind archway.\""
      }
    ]
  },
  {
    "id": "silent-harbor",
    "title": "Silent Harbor",
    "year": 2025,
    "durationSec": 6420,
    "durationLabel": "1h 47m",
    "maturityRating": "R",
    "genres": [
      "Crime",
      "Drama",
      "Neo-Noir"
    ],
    "moodTags": [
      "maritime",
      "gritty",
      "fog",
      "detective"
    ],
    "director": "Gareth Owen",
    "cast": [
      "Cillian Ward",
      "Ruth Mercer",
      "Kieran Cole"
    ],
    "synopsis": "A dockworkers union arbitrator in Belfast investigates an empty cargo container that drifted ashore with forty forged passports.",
    "posterPalette": {
      "bgFrom": "#0F151D",
      "bgTo": "#1E1114",
      "accent": "#E50914",
      "motif": "horizon"
    },
    "isOriginal": true,
    "maxQuality": "4K UHD",
    "audioFormat": "Dolby Atmos",
    "imdbScore": "8.0",
    "downloadSizeGb": 3.5,
    "chapters": [
      {
        "title": "01. Berth Four",
        "startSec": 0
      },
      {
        "title": "02. Manifest",
        "startSec": 2200
      }
    ],
    "subtitleCues": [
      {
        "startSec": 2,
        "endSec": 8,
        "text": "BELFAST DOCKS — 05:30"
      },
      {
        "startSec": 9,
        "endSec": 16,
        "text": "\"The tugboat log was wiped twelve miles off the coast.\""
      }
    ]
  },
  {
    "id": "chronos-drift",
    "title": "Chronos Drift",
    "year": 2026,
    "durationSec": 8100,
    "durationLabel": "2h 15m",
    "maturityRating": "PG-13",
    "genres": [
      "Sci-Fi",
      "Adventure"
    ],
    "moodTags": [
      "epic",
      "time",
      "visual",
      "cerebral"
    ],
    "director": "Amina Diallo",
    "cast": [
      "John Boyega",
      "Freya Lind",
      "Tariq Mansour"
    ],
    "synopsis": "A deep-ocean recovery crew rescues a sunken experimental bathyscaphe only to find its onboard logs dated forty years in the future.",
    "posterPalette": {
      "bgFrom": "#061A26",
      "bgTo": "#0A0D18",
      "accent": "#00A8E1",
      "motif": "eclipse"
    },
    "isOriginal": true,
    "maxQuality": "4K UHD",
    "audioFormat": "Dolby Atmos",
    "imdbScore": "8.6",
    "downloadSizeGb": 4.9,
    "chapters": [
      {
        "title": "01. Mariana Shelf",
        "startSec": 0
      },
      {
        "title": "02. Hull Breach",
        "startSec": 2700
      }
    ],
    "subtitleCues": [
      {
        "startSec": 2,
        "endSec": 8,
        "text": "DEPTH 4,200 METERS — PACIFIC TRENCH"
      },
      {
        "startSec": 9,
        "endSec": 16,
        "text": "\"Sonar lock confirmed. That hull matches our own beacon.\""
      }
    ]
  },
  {
    "id": "silver-axiom",
    "title": "Silver Axiom",
    "year": 2024,
    "durationSec": 6720,
    "durationLabel": "1h 52m",
    "maturityRating": "PG-13",
    "genres": [
      "Espionage",
      "Mystery",
      "Thriller"
    ],
    "moodTags": [
      "tense",
      "finance",
      "high-stakes",
      "smart"
    ],
    "director": "Jonas Berg",
    "cast": [
      "Rebecca Hall",
      "Dev Patel",
      "Stellan Borg"
    ],
    "synopsis": "When a quantitative market model begins predicting sovereign coups forty-eight hours before they erupt, its creator becomes the target of three intelligence agencies.",
    "posterPalette": {
      "bgFrom": "#141720",
      "bgTo": "#080A0F",
      "accent": "#00A8E1",
      "motif": "prism"
    },
    "isOriginal": false,
    "maxQuality": "4K UHD",
    "audioFormat": "5.1 Surround",
    "imdbScore": "8.2",
    "downloadSizeGb": 3.6,
    "chapters": [
      {
        "title": "01. Opening Bell",
        "startSec": 0
      },
      {
        "title": "02. Geneva Vault",
        "startSec": 2400
      }
    ],
    "subtitleCues": [
      {
        "startSec": 2,
        "endSec": 8,
        "text": "LONDON CANARY WHARF — 07:59"
      },
      {
        "startSec": 9,
        "endSec": 16,
        "text": "\"It is not forecasting the market. Someone is trading off our model.\""
      }
    ]
  }
];
