# Archive Ark

Color: grey

Gameplay: **Technology** - To increase their knowledge of the world through research from their floating Ark.

## Lore
With their frail and squishy bodies, the frog-kin have evolved to use their brains over their brawn. They elude predators by outsmarting them with tools, traps, and plans of escape. Their numbers never grew high, and their kin spread all throughout the world. From their earliest days, they had to learn how to adapt to any situation.

As the world advanced into an age of civilization, their disparate underdog Kin united to construct an Ark of learning and safety. A technological marvel, the floating city brought hope to a world of fighting Kin, where the huddled masses were trampled upon. For you could be allowed entry into the Ark if you passed their tests and questions.

In recent years, their power has evolved beyond mere intelligence, allowing them through sheer force of mind to peer into the future. A future which is looking very bright for their Ark.

## Starting setup

// Each faction also claims their faction effect cards, faction building blueprint.
// These tables are the setup source of truth. See README.md: Editing Kin starting setups.

| Step | Building | Location | Terrain | Adjacent terrain | River | Minimum distance | Road to | Road length | Dedication | Placement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ark | the-ark | world | mountain, forest, farmland, plains, snow, desert | - | no | 0 | - | 0 | no | choose |
| worksite | worksite | ark-board | - | - | no | 0 | - | 0 | no | automatic |
| university | university | ark-board | - | - | no | 0 | - | 0 | no | choose |
| university2 | university | ark-board | - | - | no | 0 | - | 0 | no | choose |

| Army count | Strength | Location |
| --- | --- | --- |
| 1 | 1 | ark |

**Technologies**
- Claim the following technologies: Active Discovery.

# Faction building Blueprint

## The Ark | building blueprint | ◼ | 🔘
> Resource cost: -
> Build Power cost: -
> Garrison: 5
> Build conditions: -
> Effects: You can Recruit and Deploy on The Ark as if it was a barracks. The Ark cannot be Build. Once destroyed, it is gone. See [[The Eternal Ark]] for special rules on The Ark.

# Faction Effects

## Technomancers | effect card | core
> When one of your [[technology|technologies]] becomes [[public]], gain 1 [[gear]].
// Trigger: One of your technologies becomes public: by the Publicize action of any player, you included, or in another way, such as Shoulders of Giants or Reconnaissance.
// Effect: Gain 1 gear for each technology that becomes public.

## Calculators | event card
> Secretly predict an action another player will make with a [[character]] this round. If it turns out to be true, gain 1 [[gear]] for each technology that only you know. (can only trigger once per round)
// Effect: The Archive Ark gets a popup where they choose a player, an action card, and a character in their court. When this action card is taken by that player, and it is activated by that player, and this is the first time this happens this round, the Archive Ark gains 1 gear for each technology in their court. This card taps.

## Drifting Citadel | action card
> [[Move]] the [[Ark]] to an adjacent [[unbuilt]] tile.
// Phase: Discovery
// Condition: The Ark has an adjacent unbuilt tile.
// On trigger: Select a untapped Discovery Character/Activation Card. Select an unbuilt tile adjacent to the Ark.
// Effect: Move the Ark to the selected tile.
// Extra Rules: Character power does not change the distance the Ark moves. The Ark cannot move onto a tile with an army of another player. An army on the Ark moves along with it, also when it is exhausted; then the tile must have no army at all.

## The Eternal Ark | effect card
> The Archive Ark has its own board: the ark board, which contains 2 tiles considered [[tile buildings]]. Each supports up to 6 [[slice buildings]], one per edge, regardless of their Building Conditions. [[Worksite]]s on the ark board do not produce normally, but can be built there. You cannot Deploy armies on the ark board.
// 1 - Trigger: Seasons Change
// 1 - Effect: worksites on the ark board don't produce.
// 2 - Trigger: The Eternal Ark is destroyed.
// 2 - Effect: Destroy all buildings inside the Ark. Remove the ark board from play.
// 3 - Trigger: Build, when choosing which tiles are allowed as an option for a slice building
// 3 - Effect: add all edges on the ark board to the allowed edges.

## Mass Harvest | event card
> Gain a [[basic resource]] of the tile type the [[Ark]] is standing on for each [[Worksite]] on the ark board.
// Condition: The Ark building is on the Board. The Ark Building is on a farmland, forest, or mountain. There are workites on the arkboard.
// Effect: If The Ark if on farmland, gain 1 food for each worksite on the ark board. If The Ark is on a forest, gain 1 lumber for each worksite on the ark board. If The Ark is on a mountain, gain 1 stone for each worksite on the ark board. This card taps.

# Characters

## Coppygen | Inquisitive Researcher | Discovery | 1 power
> ↷ Archeological Research
> Short description: ([[Ark]] is adjacent to a [[tile building]] of another player): With the other player's permission, you both gain 1 [[gear]].
> Condition: The Ark is adjacent to a tile building belonging to another player.
> Trigger: Click this ability ruletext. Select the adjacent tile building.
> On Trigger: The owner of the selected villageor city may choose to agree or decline.
> Payment: Regardless of if the other player agreed: Tap this character.
> Effect: Only if the other player agreed: you gain one gear, the owner of the tile building gains 1 gear.

## Agri-1F | Advanced Farming Drone | Expansion | 1 power
> ◫ Agricultural Dynamics
> Short description: When the [[Ark]] is on [[plains]], its worksites [[produce]] 1 [[food]] during [[Mass Harvest]].
> Effect: Add to the condition of Mass Harvest: plains as as possible tile that The Ark Building can be on in addition to farmland, forest, or mountain. Add tot he effect of Mass Harvest: If The Ark is on a plains, gain 1 food for each worksite on the ark board.

## Aurosphoros | Cannon-armed Mech | Control | 0 power
> ↷ Barrage Cannon
> Short description: [2 [[mana]]]: Reduce the [[strength]] of and [[army]] adjacent the [[Ark]] by 3. (this counts as an attack, and may break [[treaty|treaties]]).
> Condition: There is an army adjacent to the Ark.
> Trigger: Click this ability ruletext.
> On Trigger: select an army adjacent to the Ark.
> Payment: Pay 2 mana. Tap this character.
> Effect: The selected army loses 3 strength. If that reduces them to 0 or lower, they disband.
> Extra Rules: This counts as an attack for the purpose of breaking treaties.

## Xcav-2M | Mining Drone | Expansion | 2 power
> ◫ Geofusion
> Short description: When the [[Ark]] is on a [[mountain]], its [[garrison]] is 10.
> Condition: The Ark is on a mountain. Battle is declared against the tile the Ark is on.
> Trigger: Battle, before the effects step.
> Effect: Set the Ark's garrison to 10 for this Battle.

## Nitrosium | Devious Engineer | Discovery | 3 power
> ↷ Sabotage
> Short description: [1 [[mana]]]: Choose a [[building]] next to an [[army]]. For the rest of the [[round]], that building's [[garrison]] is not added to [[Battle]].
> Condition: There is a building next to an army you own.
> Trigger: Click this ability ruletext.
> On Trigger: Select a building next to an army you own.
> Payment: Pay 1 mana. Tap this character.
> Effect: For the rest of the round, the selected building's garrison is not added to Battle.
> Extra Rules: This is not an attack, it does not break any [[treaty|treaties]].

## Oxylium | Float Operator | Control | 2 power
> ◫ Aero Magnetism
> Short description: You may [[Explore]] with the [[Ark]] instead of an [[army]] when the Ark is adjacent, when you do, immediately [[Reclaim]] for free if its a [[treasure block]] or [[relic block]]. You choose the 3 [[basic resource]]s of a treasure block.
> Condition: Your Ark is adjacent to a tile with a ruins on it
> Trigger: For Explore, when decidign whether it is allowed.
> Effect: Add the Ark to the list of options. If it is chosen: immediately [[Reclaim]] without payment on that tile.