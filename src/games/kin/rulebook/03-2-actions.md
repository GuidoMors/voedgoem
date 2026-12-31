# Actions

| Phase     | Action              | Technology required     |
| --------- | ------------------- | ----------------------- |
| Discovery | [[Move]]            |                         |
| Discovery | [[Research]]        |                         |
| Discovery | [[Publicize]]       |                         |
| Discovery | [[Barter]]          |                         |
| Discovery | [[Dissolve]]        |                         |
| Expansion | [[Build]]           |                         |
| Expansion | [[Deploy]]          |                         |
| Expansion | [[Demolish]]        |                         |
| Expansion | [[Reclaim]]         | [[Archeology Science]]  |
| Expansion | [[Revoke]]          | [[Council Science]]     |
| Control   | [[Battle]]          |                         |
| Control   | [[Recruit]]         |                         |
| Control   | [[Reinforce]]       |                         |
| Control   | [[Harvest]]         |                         |
| Control   | [[Explore]]         | [[Archeology Science]]  |
| Control   | [[Embark]]          | [[Harbor Construction]] |


## Activating an action card

1. [[Tap]] one of your [[untap]]ped [[character]]s or untapped [[action card]]s whose [[archetype]] matches the [[phase]], and pay any costs associated with the [[action card]].
2. The rules as written on the action card activate.
3. Then your turn passes to the next player in [[natural order]].

You may activate cards of the current phase on the phase board and cards of the current phase in your court.

## Action or rule
The name of an action with a capital letter, such as Publicize, means only the action card. Without a capital letter, such as publicize, it means that it happens in any way: with the action card, or with another card or rule.

## Move | action card
> Move an [[army]] to other tiles. 
>> How far an army can move depends on the power of the activating card, and the difficulty of the terrain.
// Phase: Discovery
> Id: move
> Behavior: move
> Parameters: treasure-blocks-per-step=1, relic-blocks-per-step=1
// Condition: You have armies.
// On trigger: Select a untapped Discovery Character/Activation Card. Select an army you own.
// Payment: Tapping the selected character/activation card.
// Effect: For this Move you have speed equal to the power of the card used to activate this action. You may spend Speed to move the selected army to adjacent tiles for their [[tile speed cost]]. When you run out of speed, or when you choose to, you stop moving the Army.
// Extra Rules: You may bring 1 [[relic block]] and 1 [[treasure block]] along with the army each tile you Move. You may not move your Army off a tile if there is an adjacent army of another player without that player's permission. With an access treaty that permission is not necessary: you get the permission.


## Research | action card
> Use [[gears]] to research a [[technology]] from the [[technology board]].
// Phase: Discovery
// Condition: There is a technology you could research.
// On trigger: Select an untapped Discovery Character/Activation Card. Select a technology on the research track of the technology board.
// Payment: Pay the cost of the technology in gears. Tap the selected character/activation card.
// Effect: Claim the selected technology, and claim any cards that the technology tells you to claim.

## Publicize | action card
> Publicize a [[technology]] in a player's court. If it belongs to another player, pay 1 [[gear]] more than it costs to [[Research]].
> Parameters: extra-gear=1
>> Publicizing your own technology costs no [[gear]].
// Phase: Discovery
// Condition: There is a technology you could publicize.
// On trigger: Select an untapped Discovery Character/Activation Card. Select a technology in any player's court.
// Payment: Tap the selected character/activation card. If the selected technology belongs to another player, pay its gear cost plus 1 gear. Publicizing your own technology costs no gear.
// Effect: The selected technology is publicized: it becomes [[public]].

## Barter | action card
> Trade resources, treaties, and characters with another player.
// Phase: Discovery
// Condition: None.
// On trigger: Select an untapped Discovery Character/Activation Card. Select a player. Then select a certain amount of bartering goods from your court. Then select a certain amount of bartering goods from the selected player's court.
// Payment: Tap the selected character/activation card.
// Effect: The selected player may accept or decline the offer. If accepted, move the items selected in your court to their court and the items selected in their court to your court. If declined, no resources or cards are transferred, the selected character/activation card remains tapped, and the offering player's turn ends.
// Extra Rules: You can only barter your own trade treaties. You cannot barter the trade treaties you have received from others. A barter is successful only if the selected player accepts it.

## Dissolve | action card
> Dissolve a [[treaty]] you hold from another player.
// Phase: Discovery
// Condition: There is a treaty you could dissolve.
// On trigger: Select an untapped Discovery Character/Activation Card. Select a treaty in your court given to you by another player.
// Payment: Tap the selected character/activation card.
// Effect: Dissolve the selected treaty. The treaty's consequences apply as written on the treaty.
// Extra Rules: Returning a treaty does not count as you breaking it.

## Build | action card
> Place a building on the [[world board]] by paying its construction cost. You can build on a tile with an army, or on a tile adjacent to another building.
// Phase: Expansion
// Condition: None.
// On trigger: Select an untapped Expansion Character/Activation Card. Select a building blueprint in your court or on the building board. Select a tile/edge to place the building on that meets the Building Conditions. Select enough Expansion Characters/Activation Cards with enough power to satisfy the build power of the selected building.
// Payment: Tap the selected character/activation cards. Pay the construction cost of the building.
// Effect: Place a building of the selected building blueprint on the selected tile/edge. You own that building.
// Extra Rules: You cannot build on a slot that is already built.

## Deploy | action card
> Pay 2 [[food]] to place a new [[army]] on a [[Barracks]] (or another building you can recruit on).
// Phase: Expansion
> Id: deploy
> Behavior: deploy
> Parameters: default-resource=food, resource-cost=2, strength=1
// Condition: You have a building on which you can Deploy. You have fewer armies than your [[army limit]]. You have 2 food.
// On trigger: Select an untapped Expansion Character/Activation Card. Select a building you own on which you may Deploy armies.
// Payment: Tap the selected character/activation card. Pay 2 food.
// Effect: Put an army of strength 1 on the tile with the building.

## Demolish | action card
> Remove a building on a tile with an [[army]].
>> Can also be used on Walls with 4 power.
// Phase: Expansion
> Id: demolish
> Behavior: demolish
> Parameters: building-power=3, wall-power=4
// Condition: You have a building that can be demolished, or you have an army adjacent to a wall. A wall is adjacent to all 4 tiles that its edge touches.
// On trigger: Select untapped Expansion Characters/Activation Cards with a total of at least 3 build power. Then select a building you own with an army you own on the same tile, or select a wall that is adjacent to your army. Walls from other players are allowed. If a wall was selected and the selected Expansion Character/Activation Card has less than 4 power, select additional Expansion Characters/Activation Cards until 4 power is reached.
// Payment: Tap the selected character/activation cards.
// Effect: Remove the selected building from play. If the army was owned by another player, this counts towards breaking treaties.

## Reclaim | action card
> Reclaim a [[treasure block]] or [[relic block]] on a tile building.
// Phase: Expansion
> Id: reclaim
> Behavior: reclaim
> Parameters: treasure-basic-resources=3, relic-gain=1
// Condition: You have an army that can Reclaim.
// On trigger: Select an untapped Expansion Character/Activation Card. Select a tile building you own with a relic block or treasure block on the tile.
// Payment: Tap the selected character/activation card.
// Effect: Remove all relic and treasure blocks from that tile. You gain 3 basic resources of your choice per treasure block and 1 relic per relic block removed.

## Revoke | action card
> Spend 5 power to discard an enacted law.
// Phase: Expansion
> Id: revoke
> Behavior: revoke
> Parameters: power=5
// Condition: There is an enacted law. You have 5 untapped Expansion power.
// On trigger: Select an untapped Expansion Character/Activation Card. Select a law card. Select activation cards and character cards that add up to 5 power.
// Payment: Tap the selected character/activation cards.
// Effect: Discard the selected law card.

## Battle | action card
> Start a battle with an [[army]] against another army. Both sides roll dice to deal [[hit]] or [[block]].
// Phase: Control
// Condition: You own an army that is adjacent to a tile building, center building, or army owned by another player.
// On trigger: Select an untapped Control Character. Activation cards can only be used for a Battle in a simplified game. Select an army that is adjacent to a tile building, center building, or army owned by another player. Select a tile adjacent to the selected army that contains either a tile building, center building, or army.
// Payment: Tap the selected character.
// Effect:
// Step: **Generals.** You are the attacker. The other player is the defender. The character you tapped for the Battle action is the [[attacking general]]. The defender may respond by tapping a Control character in their court. If they do, that character is the [[defending general]]. In a simplified game both sides tap activation cards instead.
// Step: **Pool Strength.** Calculate the pools of strength. Each side has its own pool of strength. Add up the following for each side:
// - The power of that side's general.
// - The strength of the army on that side's tile.
// - The [[garrison]] of the building on the defender's tile, if any. The attacker does not add any garrison from buildings on their tile.
// - Any abilities from characters in court that add strength to pools.
// Step: **Roll dice.** Each side rolls 1 die per point of strength in their respective pools. They may choose any combination of combat dice available to them. At the start of the game, only the strategic dice are available to players, but more can be unlocked through technologies.
// Step: **Resolve Dice.**
// - Add self hits to the hit total of your opponent.
// - Subtract the defender's blocks from the attacker's hits. Subtract the attacker's blocks from the defender's hits.
// - Remaining hits are dealt to armies first. Each hit reduces an army's strength by 1. An army at 0 strength is [[disband]]ed.
// - If hits remain after the defender's armies, the building on the tile is destroyed if the remaining hits are at least its garrison. A building with no garrison and no army on it is destroyed immediately, with no dice required.
// Step: **Ambush.** Each side checks separately whether the opposing general can be taken hostage. The defending general can be taken hostage if the defender's tile is unbuilt; the attacking general can be taken hostage if the attacker's tile is unbuilt. The side attempting to take a general hostage must have dealt at least 1 unblocked hit and rolled an [[ambush]] total greater than that general's power. If both sides meet these conditions, both generals become hostages. Activation cards are never taken hostage.
// Extra Rules: Buildings are destroyed, not captured. Ownership of buildings cannot be transferred through Battle.

## Recruit | action card
> Pay 2 [[food]] to increase the [[strength]] of an [[army]] on a [[Barracks]] (or another building that can Recruit).
// Phase: Control
> Id: recruit
> Behavior: recruit
> Parameters: default-resource=food, resource-cost=2, strength-gain=1
// Condition: You own an army with less strength than its maximum strength on a building you own that can Recruit.
// On trigger: Select an untapped Control Character/Activation Card. Select an army with less strength than its maximum strength on a building you own that can Recruit.
// Payment: Tap the selected character/activation card. Pay 2 food.
// Effect: Add 1 strength to the selected army.
// Extra Rules: The maximum strength of an army is 3 by default. It can be increased by the Technology: Greater Army Strength.

## Reinforce | action card
> Exchange [[strength]] between two adjacent [[army|armies]].
// Phase: Control
> Id: reinforce
> Behavior: reinforce
> Parameters: adjacent-distance=1
// Condition: You own two adjacent armies and neither is at maximum strength.
// On trigger: 0. Select an untapped Control Character/Activation Card. 1. Select an army you own. 2. Select an army adjacent to the selected army.
// Payment: Tap the selected character/activation cards.
// Effect: Exchange any amount of strength between the two selected armies.
// Extra Rules: Neither army may go above the maximum strength of an army.

## Harvest | action card
> Put an [[army]] to work on [[farmland]], [[forest]], or [[mountain]]s, gaining a resource of that type. You cannot Harvest on a [[tile building]]. The army becomes [[overexhausted]]: it cannot [[Move]], [[Battle]], or [[Harvest]] this round and next.
// Phase: Control
> Id: harvest
> Behavior: harvest
> Parameters: resource-gain=1
// Condition: You own an army on farmland, forest, or mountain, on a tile without a tile building.
// On trigger: Select an untapped Control Character/Activation Card. Select an army you own on farmland, forest, or mountain, on a tile without a tile building.
// Payment: Tap the selected character/activation cards.
// Effect: Gain 1 resource of that tile's type. Farmland gives food, mountain gives stone, and forest gives lumber. Give the selected army the overexhausted status.
// Extra Rules: The army is overexhausted for the rest of this round. At the next [[Seasons Change]], it becomes exhausted. It remains exhausted for that round and is cleared at the following Seasons Change.

## Explore | action card
> Explore a [[ruins]] with an [[army]] to find a [[warp]], [[treasure block]], or [[relic block]].
// Phase: Control
> Id: explore
> Behavior: explore
> Parameters: dice-faces=6, warp-mana=2, warp-max=2, treasure-max=4, relic-gain=1
// Condition: You own an army on a ruins.
// On trigger: Select an untapped Control Character/Activation Card. Select an army you own on a ruins.
// Payment: Tap the selected character/activation cards.
// Effect: Roll a d6 and remove the ruins block.
// On 1 to 2, the ruins is a warp: immediately claim 2 mana.
// On 3 to 4, the ruins is a treasure: put a treasure block on that tile.
// On 5 to 6, the ruins is a relic: put a relic block on that tile.

## Embark | action card
> Move onto an [[ocean]] with an [[army]] on a [[Harbor]] (or another building that can embark). The army is then [[embarked]]: it can move over oceans.
// Phase: Control
// Condition: You own an army on a harbor with an adjacent ocean tile.
// On trigger: Select an untapped Control Character/Activation Card. Select an army you own on a harbor. Then select an adjacent ocean tile.
// Payment: Tap the selected character/activation cards.
// Effect: Move the selected army onto the selected tile. Give it the embarked status.
