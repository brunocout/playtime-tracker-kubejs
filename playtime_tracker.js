// server_scripts/playtime_tracker.js

// Stores player playtime data
let playerPlaytime = {}
let playerSessionStart = {}
let actionbarEnabled = {}

// Load saved data when server starts
ServerEvents.loaded(event => {
    const server = event.server
    const data = server.persistentData

    if (data.contains('playerPlaytime')) {
        playerPlaytime = JSON.parse(data.getString('playerPlaytime'))
    }
})

// When player joins the server
PlayerEvents.loggedIn(event => {
    const player = event.player
    const uuid = player.stringUuid

    // Record login time
    playerSessionStart[uuid] = Date.now()

    // Initialize time for new players
    if (!playerPlaytime[uuid]) {
        playerPlaytime[uuid] = 0
    }

    // Enable actionbar by default
    if (actionbarEnabled[uuid] === undefined) {
        actionbarEnabled[uuid] = true
    }

    // Welcome message with playtime
    const loginHours = Math.floor(playerPlaytime[uuid] / 3600000)
    const loginMinutes = Math.floor((playerPlaytime[uuid] % 3600000) / 60000)

    player.tell(Text.of(
        '§6§l[Playtime] §eYou have played §a' +
        loginHours + 'h ' + loginMinutes + 'm §eon this server!'
    ))
})

// When player leaves the server
PlayerEvents.loggedOut(event => {
    const player = event.player
    const uuid = player.stringUuid

    if (playerSessionStart[uuid]) {
        const sessionTime = Date.now() - playerSessionStart[uuid]
        playerPlaytime[uuid] = (playerPlaytime[uuid] || 0) + sessionTime

        delete playerSessionStart[uuid]
        savePlaytimeData(event.server)
    }
})

// Update actionbar and save data periodically
ServerEvents.tick(event => {

    // Update actionbar every 2 seconds
    if (event.server.tickCount % 40 === 0) {
        event.server.players.forEach(player => {
            const uuid = player.stringUuid
            if (actionbarEnabled[uuid]) {
                updateActionBar(player)
            }
        })
    }

    // Save data every 5 minutes
    if (event.server.tickCount % 6000 === 0) {

        event.server.players.forEach(player => {
            const uuid = player.stringUuid
            if (playerSessionStart[uuid]) {
                const currentSession = Date.now() - playerSessionStart[uuid]
                playerPlaytime[uuid] = (playerPlaytime[uuid] || 0) + currentSession
                playerSessionStart[uuid] = Date.now()
            }
        })

        savePlaytimeData(event.server)
    }
})

// Function to update actionbar
function updateActionBar(player) {
    const uuid = player.stringUuid

    let totalTime = playerPlaytime[uuid] || 0
    if (playerSessionStart[uuid]) {
        totalTime += Date.now() - playerSessionStart[uuid]
    }

    const barDays = Math.floor(totalTime / 86400000)
    const barHours = Math.floor((totalTime % 86400000) / 3600000)
    const barMinutes = Math.floor((totalTime % 3600000) / 60000)

    const text =
        '§6§l» §f§lPlaytime: §e' +
        barDays + '§7d §e' +
        barHours + '§7h §e' +
        barMinutes + '§7m §6§l«'

    player.runCommandSilent('title @s actionbar ' + JSON.stringify(text))
}

// Save persistent data
function savePlaytimeData(server) {
    const data = server.persistentData
    data.putString('playerPlaytime', JSON.stringify(playerPlaytime))
}

// Register commands
ServerEvents.commandRegistry(event => {
    const { commands: Commands } = event

    // /playtime
    event.register(
        Commands.literal('playtime')
            .executes(ctx => {
                const player = ctx.source.player
                if (!player) return 0

                const uuid = player.stringUuid
                let totalTime = playerPlaytime[uuid] || 0

                if (playerSessionStart[uuid]) {
                    totalTime += Date.now() - playerSessionStart[uuid]
                }

                const statDays = Math.floor(totalTime / 86400000)
                const statHours = Math.floor((totalTime % 86400000) / 3600000)
                const statMinutes = Math.floor((totalTime % 3600000) / 60000)
                const statSeconds = Math.floor((totalTime % 60000) / 1000)

                player.tell('')
                player.tell(Text.of('§6§l╔════════════════════════════╗'))
                player.tell(Text.of('§6§l║  §e§lPLAYTIME STATS'))
                player.tell(Text.of('§6§l╠════════════════════════════╣'))
                player.tell(Text.of('§6§l║  §fPlayer: §a' + player.name.string))
                player.tell(Text.of('§6§l║  §fDays: §e' + statDays + 'd'))
                player.tell(Text.of('§6§l║  §fHours: §e' + statHours + 'h'))
                player.tell(Text.of('§6§l║  §fMinutes: §e' + statMinutes + 'm'))
                player.tell(Text.of('§6§l║  §fSeconds: §e' + statSeconds + 's'))
                player.tell(Text.of('§6§l╚════════════════════════════╝'))
                player.tell('')

                return 1
            })
    )

    // /playtime top
    event.register(
        Commands.literal('playtime')
            .then(
                Commands.literal('top')
                    .executes(ctx => {
                        const player = ctx.source.player
                        if (!player) return 0

                        let rankings = []

                        for (let uuid in playerPlaytime) {
                            let totalTime = playerPlaytime[uuid]
                            if (playerSessionStart[uuid]) {
                                totalTime += Date.now() - playerSessionStart[uuid]
                            }
                            rankings.push({ uuid: uuid, time: totalTime })
                        }

                        rankings.sort((a, b) => b.time - a.time)

                        player.tell('')
                        player.tell(Text.of('§6§l╔════════════════════════════╗'))
                        player.tell(Text.of('§6§l║  §e§lTOP 10 PLAYTIME'))
                        player.tell(Text.of('§6§l╠════════════════════════════╣'))

                        let rankHours
                        let rankMinutes

                        for (let i = 0; i < Math.min(10, rankings.length); i++) {

                            rankHours = Math.floor(rankings[i].time / 3600000)
                            rankMinutes = Math.floor((rankings[i].time % 3600000) / 60000)

                            let playerName = rankings[i].uuid.substring(0, 8)
                            ctx.source.server.players.forEach(p => {
                                if (p.stringUuid === rankings[i].uuid) {
                                    playerName = p.name.string
                                }
                            })

                            player.tell(Text.of(
                                '§6§l║  §e#' + (i + 1) +
                                ' §f' + playerName +
                                ' §7- §a' + rankHours + 'h ' + rankMinutes + 'm'
                            ))
                        }

                        player.tell(Text.of('§6§l╚════════════════════════════╝'))
                        player.tell('')

                        return 1
                    })
            )
    )

    // /playtime toggle
    event.register(
        Commands.literal('playtime')
            .then(
                Commands.literal('toggle')
                    .executes(ctx => {
                        const player = ctx.source.player
                        if (!player) return 0

                        const uuid = player.stringUuid
                        actionbarEnabled[uuid] = !actionbarEnabled[uuid]

                        if (actionbarEnabled[uuid]) {
                            updateActionBar(player)
                            player.tell(Text.of('§a§lActionbar enabled!'))
                        } else {
                            player.runCommandSilent('title @s actionbar ""')
                            player.tell(Text.of('§c§lActionbar disabled!'))
                        }

                        return 1
                    })
            )
    )
})