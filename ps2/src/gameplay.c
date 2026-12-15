#include "gameplay.h"

#define PLAYER_SPEED 2.2f
#define ENEMY_SPEED 0.65f
#define ATTACK_RANGE 112.0f
#define ENEMY_NOTICE_RANGE 340.0f
#define ENEMY_ATTACK_RANGE 58.0f

static const float enemy_start_x[GAME_ENEMY_COUNT] = {
    390.0f, 820.0f, 1290.0f, 1810.0f, 2390.0f
};

void game_init(GameState *game)
{
    int i;
    game->player_x = 120.0f;
    game->facing = 1;
    game->hp = 100;
    game->max_hp = 100;
    game->potions = 3;
    game->gold = 60;
    game->xp = 0;
    game->level = 1;
    game->kills = 0;
    game->attack_cooldown = 0;
    game->attack_animation = 0;
    game->dodge_cooldown = 0;
    game->invulnerable = 0;
    game->game_over = 0;
    game->previous_input = 0;
    for (i = 0; i < GAME_ENEMY_COUNT; ++i) {
        game->enemies[i].x = enemy_start_x[i];
        game->enemies[i].hp = 3;
        game->enemies[i].attack_cooldown = 0;
        game->enemies[i].active = 1;
    }
}

static void award_experience(GameState *game, int amount)
{
    game->xp += amount;
    while (game->xp >= game->level * 100) {
        game->xp -= game->level * 100;
        ++game->level;
        game->max_hp += 12;
        game->hp += 30;
        if (game->hp > game->max_hp) game->hp = game->max_hp;
    }
}

static void attack_nearest_enemy(GameState *game)
{
    int i;
    int target = -1;
    float nearest = ATTACK_RANGE + 1.0f;
    for (i = 0; i < GAME_ENEMY_COUNT; ++i) {
        float distance;
        if (!game->enemies[i].active) continue;
        distance = game->enemies[i].x - game->player_x;
        if (distance < 0.0f) distance = -distance;
        if (distance <= ATTACK_RANGE &&
            (game->enemies[i].x - game->player_x) * game->facing >= 0.0f &&
            distance < nearest) {
            nearest = distance;
            target = i;
        }
    }
    if (target < 0) return;

    --game->enemies[target].hp;
    if (game->enemies[target].hp <= 0) {
        game->enemies[target].active = 0;
        ++game->kills;
        game->gold += 20;
        award_experience(game, 35);
    }
}

void game_update(GameState *game, unsigned int input)
{
    unsigned int pressed = input & ~game->previous_input;
    int direction = 0;
    int i;

    if (game->game_over) {
        if (pressed & GAME_INPUT_RESTART) game_init(game);
        game->previous_input = input;
        return;
    }

    if (input & GAME_INPUT_LEFT) direction = -1;
    else if (input & GAME_INPUT_RIGHT) direction = 1;
    if (direction) game->facing = direction;
    game->player_x += direction * PLAYER_SPEED;
    if (game->player_x < 0.0f) game->player_x = 0.0f;
    if (game->player_x > GAME_WORLD_LENGTH) game->player_x = GAME_WORLD_LENGTH;

    if (game->attack_cooldown > 0) --game->attack_cooldown;
    if (game->attack_animation > 0) --game->attack_animation;
    if (game->dodge_cooldown > 0) --game->dodge_cooldown;
    if (game->invulnerable > 0) --game->invulnerable;

    if ((pressed & GAME_INPUT_DODGE) && game->dodge_cooldown == 0) {
        int dodge_direction = direction ? direction : 1;
        game->player_x += dodge_direction * 54.0f;
        if (game->player_x < 0.0f) game->player_x = 0.0f;
        if (game->player_x > GAME_WORLD_LENGTH) game->player_x = GAME_WORLD_LENGTH;
        game->dodge_cooldown = 45;
        game->invulnerable = 28;
    }

    if ((pressed & GAME_INPUT_ATTACK) && game->attack_cooldown == 0) {
        game->attack_animation = 9;
        game->attack_cooldown = 22;
        attack_nearest_enemy(game);
    }

    if ((pressed & GAME_INPUT_POTION) && game->potions > 0 &&
        game->hp < game->max_hp) {
        --game->potions;
        game->hp += 40;
        if (game->hp > game->max_hp) game->hp = game->max_hp;
    }

    for (i = 0; i < GAME_ENEMY_COUNT; ++i) {
        GameEnemy *enemy = &game->enemies[i];
        float distance;
        if (!enemy->active) continue;

        distance = enemy->x - game->player_x;
        if (distance < 0.0f) distance = -distance;
        if (distance > ENEMY_NOTICE_RANGE) continue;

        if (enemy->attack_cooldown > 0) --enemy->attack_cooldown;
        if (distance > ENEMY_ATTACK_RANGE) {
            enemy->x += enemy->x > game->player_x ? -ENEMY_SPEED : ENEMY_SPEED;
        } else if (enemy->attack_cooldown == 0) {
            enemy->attack_cooldown = 75;
            if (game->invulnerable == 0) {
                game->hp -= 10;
                game->invulnerable = 28;
                if (game->hp <= 0) {
                    game->hp = 0;
                    game->game_over = 1;
                    break;
                }
            }
        }
    }

    game->previous_input = input;
}
