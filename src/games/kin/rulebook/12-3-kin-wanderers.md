# Wanderers

Color: light blue

Gameplay: **Exploration** - They wish to explore the ruins of the world and find its relics.

## Lore
While the Monkeys and Lions tower and bicker over vast lands and empires, they miss the small secrets right below them. But those that they trampled on, the critters that hid from their violence, did not have such poor wisdom. Below the earth are buried ancient treasures of learning and wealth. Having no taste or skill for war, the critters gained a taste and skill for adventure.

The most adventurous of these critters were the foxes of the poles, who with their camps wandered the world, away from the war in search of these relics of times past. Having lived in these harsh frozen lands for as long as they can remember, they have learned to squeeze every last drop out of every last resource.

## Starting setup

// Each faction also claims their faction effect cards, faction building blueprint.
// These tables are the setup source of truth. See README.md: Editing Kin starting setups.

| Step | Building | Location | Terrain | Adjacent terrain | River | Minimum distance | Road to | Road length | Dedication | Placement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| village | village | world | snow | - | no | 3 | - | 0 | no | choose |
| worksite | worksite | village | - | farmland, forest, mountain | no | 0 | - | 0 | no | choose |
| worksite2 | worksite | village | - | farmland, forest, mountain | no | 0 | - | 0 | no | choose |
| university | university | village | - | - | no | 0 | - | 0 | no | choose |

| Army count | Strength | Location |
| --- | --- | --- |
| 1 | 1 | village |

**Technologies**
- Claim the following technologies: Archeology Science, Ambush Combat.

# Faction building

## Vault | building blueprint | ◼ | 🏦
> Resource cost: 3 stone
> Build Power cost: 2
> Garrison: 2
> Build conditions: Must be built on snow. Costs 1 [[army limit]] to build.
> Effects: Armies can be deployed on it as if it were a barracks. An army on a Vault tile can Reclaim relics, even without a tile building. Enemy armies take 1 extra damage from the Attrition event.


# Faction Effects

## Arctic | effect card | core
> Your [[army|armies]] are immune to the [[Attrition]] event.
// Trigger: Attrition, before effects.
// Effect: Your armies are unaffected by the Attrition event.

## Snow Strider | effect card
> Moving from [[snow]] to snow costs ½. When you [[Move]] an [[army]], the top and bottom tiles of the same column count as adjacent.
// 1 - Condition: You are moving from a snow tile to another snow tile.
// 1 - Trigger: Move, when calculating tile speed cost.
// 1 - Effect: The tile speed cost for moving from snow to snow is reduced to ½.
// 2 - Trigger: Move, when checking tile adjacency.
// 2 - Effect: For you, the top tile and the bottom tile of the same column count as adjacent.
// Extra Rules: This is only for the Move action. You cannot Battle or use an ability across the top and bottom of the board.

## Nomads | action card
> Move a [[village]] you own to an adjacent [[snow]] tile.
// Phase: Discovery
// Condition: You own a village adjacent to a snow tile.
// On trigger: Select a untapped Discovery Character/Activation Card. Select a village adjacent to a snow. select a snow tile adjacent to the village.
// Payment: Tapping the selected character/activation cards.
// Effect: Move the selected village and any slice buildings on the same tile to the selected snow tile.
// Extra Rules: The village cannot move onto a tile with an army of another player. Buildings whose conditions are no longer met stop producing until those conditions are met again, like worksites not adjacent to farmland, forest, or mountains, or markets not adjacent to rivers.

## Relic Seekers | effect card
> When you [[Explore]] a [[ruins]], you always find a [[relic]]. 
> When you attack, if your [[ambush]] total is equal to or higher than the number of [[relic]] the other player has, you may steal 1 [[relic]] from them instead of taking a general [[hostage]].
// 1 - Condition: You Explore a ruins.
// 1 - Trigger: Explore, when determining the ruin's contents.
// 1 - Effect: You find a relic block, instead of randomly determined relic block, warp or treasure block.
// 2 - Condition: You are attacking, your ambush total is equal to or higher than the number of relics the other player has, and they have at least 1 relic.
// 2 - Trigger: Battle, before the ambush step.
// 2 - On Trigger: Choose whether to steal 1 relic from the other player instead of taking a general hostage.
// 2 - Effect: If you choose to steal a relic, take 1 relic from the other player instead of taking a general hostage.


# Characters

## Fjarjarl | Longship Captain | Discovery | 2 power
> ◫ Seafarer
> Short description: [[Embarked]] [[army|armies]] [[Move]] onto [[ocean]]s at a [[tile speed cost]] of ⅓ instead of ½.
> Condition: Army used in the Move is embarked.
> Trigger: Move, before effect step.
> Effect: the embarked Army has an ocean tiles at a cost of ⅓ instead of ½ as long as they remain embarked.

## Herne | Keen Eyed Huntress | Control | 2 power
> ◫ Expert Hunter
> Short description: (3 [[relics]]) - When you use this [[character]] to [[Harvest]] on a [[forest]], gain 2 [[food]].
> Condition: You have at least 3 [[relics]]. The Harvesting army is on a forest.
> Trigger: Harvest, after on trigger step.
> Effect: gain 2 [[food]] instead of the 1 resource of that tile's type.

## Eyir | The Ancient Crone | Expansion | 2 power
> ↷ Blizzard
> Short description: [4 [[mana]]] - All armies on unbuilt snow suffer [[Attrition]].
> Condition: Expansion Phase. You have at least 4 [[mana]].
> Trigger: Click this ability ruletext.
> Payment: Pay 4 [[mana]]. Tap this [[character]].
> Effect: Activate the Attrition event again, even though its tapped.

## Njarny | Vault Stockpiler | Expansion | 2 power
> ◫ Winterhoard
> Short description: When you [[Reclaim]] using this[[character]] to gain 1 [[mana]].
> Condition: You are performing a Reclaim action with this character
> Trigger: Reclaim, after it fully resolves
> Effect: Gain 1 mana.

## Trotskyr | Upholder of the Motherland | Control | 0 power
> ◫ The Great Fortifier
> Short description: This [[character]]'s [[power]] is equal to the number of [[Fort]]s you have, to a maximum of 5.
> Trigger: [[Seasons Change]]
> Effect: Set this character's power to to the number of forts owned by this player, up to a maximum of 5 strength.

## Saga | Global Globetrotter | Discovery | 4 power
> No ability.