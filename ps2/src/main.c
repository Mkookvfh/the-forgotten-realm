#include <math.h>
#include <sifrpc.h>
#include <tamtypes.h>
#include <libpad.h>
#include <gsKit.h>
#include <dmaKit.h>
#include <stdio.h>
#include "gameplay.h"

#define FOOTSTEP_DISTANCE 48.0f
#define RUMBLE_FRAMES 2

/* Surface zones are provisional until the full level map is authored. */
enum Surface { SURFACE_GRASS, SURFACE_WOOD, SURFACE_WATER, SURFACE_FOREST, SURFACE_SNOW };
enum Region { REGION_VALLEY, REGION_GLOWWOOD, REGION_LAKE, REGION_SUMMIT };

static enum Region region_at(float world_x)
{
    if (world_x < 900.0f) return REGION_VALLEY;
    if (world_x < 1800.0f) return REGION_GLOWWOOD;
    if (world_x < 2700.0f) return REGION_LAKE;
    return REGION_SUMMIT;
}

static unsigned char pad_buffer[256] __attribute__((aligned(64)));
static int rumble_ready = 0;
static int rumble_enabled = 1;
static int rumble_frames_left = 0;
static float distance_since_step = 0.0f;
static float previous_player_x = 120.0f;
static int previous_select_down = 0;

static u64 color(u8 r, u8 g, u8 b)
{
    return GS_SETREG_RGBAQ(r, g, b, 0x00, 0);
}

static void rect(GSGLOBAL *gs, float x, float y, float w, float h, u64 c)
{
    gsKit_prim_sprite(gs, x, y, x + w, y + h, 1, c);
}

static void triangle(GSGLOBAL *gs, float x1, float y1, float x2, float y2,
                    float x3, float y3, u64 c)
{
    gsKit_prim_triangle(gs, x1, y1, x2, y2, x3, y3, 1, c);
}

static void tree(GSGLOBAL *gs, float x, float ground, float scale)
{
    rect(gs, x - 4 * scale, ground - 42 * scale, 8 * scale, 42 * scale,
         color(91, 62, 43));
    triangle(gs, x - 25 * scale, ground - 24 * scale, x, ground - 78 * scale,
             x + 25 * scale, ground - 24 * scale, color(42, 111, 72));
    triangle(gs, x - 19 * scale, ground - 44 * scale, x, ground - 92 * scale,
             x + 19 * scale, ground - 44 * scale, color(66, 143, 89));
}

static enum Surface surface_at(float world_x)
{
    if (world_x < 750.0f) return SURFACE_GRASS;
    if (world_x < 1050.0f) return SURFACE_WOOD;
    if (world_x < 1700.0f) return SURFACE_WATER;
    if (world_x < 2450.0f) return SURFACE_FOREST;
    return SURFACE_SNOW;
}

static int surface_rumble_strength(enum Surface surface)
{
    switch (surface) {
        case SURFACE_WOOD: return 24;
        case SURFACE_WATER: return 12;
        case SURFACE_FOREST: return 16;
        case SURFACE_SNOW: return 14;
        case SURFACE_GRASS:
        default: return 10;
    }
}

static void stop_rumble(void)
{
    char motors[6] = { 0, 0, (char)0xff, (char)0xff, (char)0xff, (char)0xff };
    if (rumble_ready) padSetActDirect(0, 0, motors);
    rumble_frames_left = 0;
}

static void start_footstep_rumble(enum Surface surface)
{
    char motors[6] = { 0, 0, (char)0xff, (char)0xff, (char)0xff, (char)0xff };
    if (!rumble_ready || !rumble_enabled) return;
    motors[1] = (char)surface_rumble_strength(surface);
    padSetActDirect(0, 0, motors);
    rumble_frames_left = RUMBLE_FRAMES;
}

static int game_char_index(char character)
{
    if (character >= 'A' && character <= 'Z') return character - 'A';
    if (character >= '0' && character <= '9') return 26 + character - '0';
    return -1;
}

static void draw_text(GSGLOBAL *gs, float x, float y, const char *text,
                      float scale, u64 tint)
{
    static const unsigned char glyphs[36][5] = {
        {7, 5, 7, 5, 5}, {6, 5, 6, 5, 6}, {7, 4, 4, 4, 7},
        {6, 5, 5, 5, 6}, {7, 4, 6, 4, 7}, {7, 4, 6, 4, 4},
        {7, 4, 5, 5, 7}, {5, 5, 7, 5, 5}, {7, 2, 2, 2, 7},
        {1, 1, 1, 5, 7}, {5, 5, 6, 5, 5}, {4, 4, 4, 4, 7},
        {5, 7, 7, 5, 5}, {5, 7, 7, 7, 5}, {7, 5, 5, 5, 7},
        {7, 5, 7, 4, 4}, {7, 5, 5, 7, 1}, {7, 5, 7, 6, 5},
        {7, 4, 7, 1, 7}, {7, 2, 2, 2, 2}, {5, 5, 5, 5, 7},
        {5, 5, 5, 5, 2}, {5, 5, 7, 7, 5}, {5, 5, 2, 5, 5},
        {5, 5, 2, 2, 2}, {7, 1, 2, 4, 7},
        {7, 5, 5, 5, 7}, {2, 6, 2, 2, 7}, {7, 1, 7, 4, 7},
        {7, 1, 7, 1, 7}, {5, 5, 7, 1, 1}, {7, 4, 7, 1, 7},
        {7, 4, 7, 5, 7}, {7, 1, 1, 1, 1}, {7, 5, 7, 5, 7},
        {7, 5, 7, 1, 7}
    };
    while (*text) {
        int index = game_char_index(*text++);
        int row, column;
        if (index >= 0) {
            for (row = 0; row < 5; ++row) {
                for (column = 0; column < 3; ++column) {
                    if (glyphs[index][row] & (1u << (2 - column)))
                        rect(gs, x + column * scale, y + row * scale,
                             scale, scale, tint);
                }
            }
        }
        x += scale * 4.0f;
    }
}

static void draw_hud(GSGLOBAL *gs, const GameState *game)
{
    char value[12];
    float width = (float)gs->Width;
    float hp_width = 132.0f * game->hp / game->max_hp;
    u64 ivory = color(242, 231, 197);

    rect(gs, 8, 8, 226, 72, color(24, 27, 35));
    rect(gs, 8, 8, 226, 2, color(190, 148, 79));
    draw_text(gs, 16, 15, "FORGOTTEN REALM", 2, ivory);
    draw_text(gs, 16, 31, "HP", 2, ivory);
    rect(gs, 42, 31, 136, 8, color(65, 53, 54));
    rect(gs, 44, 33, hp_width, 4, color(179, 47, 53));
    draw_text(gs, 16, 47, "LVL", 2, ivory);
    sprintf(value, "%d", game->level);
    draw_text(gs, 46, 47, value, 2, ivory);
    draw_text(gs, 75, 47, "XP", 2, ivory);
    rect(gs, 96, 49, 82, 6, color(55, 59, 68));
    rect(gs, 98, 51, 78.0f * game->xp / (game->level * 100.0f), 2,
         color(90, 171, 192));

    rect(gs, width - 156, 8, 148, 62, color(24, 27, 35));
    rect(gs, width - 156, 8, 148, 2, color(190, 148, 79));
    draw_text(gs, width - 148, 15, "HUNT", 2, ivory);
    sprintf(value, "%d/5", game->kills);
    draw_text(gs, width - 148, 31, value, 2, ivory);
    draw_text(gs, width - 148, 45, "POTIONS", 2, ivory);
    sprintf(value, "%d", game->potions);
    draw_text(gs, width - 88, 45, value, 2, color(115, 194, 220));

    rect(gs, 8, gs->Height - 33, 274, 25, color(24, 27, 35));
    draw_text(gs, 16, gs->Height - 26, "SQUARE ATTACK", 2, ivory);
    draw_text(gs, 16, gs->Height - 15, "CIRCLE DODGE TRI POTION", 1.5f,
              color(205, 198, 174));
    rect(gs, width - 80, gs->Height - 33, 72, 25, color(24, 27, 35));
    draw_text(gs, width - 72, gs->Height - 26, "GOLD", 2, ivory);
    sprintf(value, "%d", game->gold);
    draw_text(gs, width - 72, gs->Height - 15, value, 1.5f,
              color(238, 195, 91));

    if (game->game_over) {
        rect(gs, width * 0.5f - 115, gs->Height * 0.5f - 34, 230, 68,
             color(18, 19, 26));
        draw_text(gs, width * 0.5f - 76, gs->Height * 0.5f - 20,
                  "YOU FELL", 3, color(224, 89, 84));
        draw_text(gs, width * 0.5f - 92, gs->Height * 0.5f + 4,
                  "CROSS RESTART", 2, ivory);
    } else if (game->kills >= GAME_ENEMY_COUNT) {
        rect(gs, width * 0.5f - 120, 78, 240, 26, color(18, 34, 31));
        draw_text(gs, width * 0.5f - 92, 86, "QUEST COMPLETE", 2,
                  color(152, 220, 159));
    }
}

static void draw_enemy(GSGLOBAL *gs, float x, float ground, int hp)
{
    rect(gs, x - 11, ground - 43, 22, 18, color(79, 45, 50));
    rect(gs, x - 13, ground - 25, 26, 24, color(106, 52, 54));
    rect(gs, x - 12, ground - 1, 9, 15, color(53, 43, 47));
    rect(gs, x + 3, ground - 1, 9, 15, color(53, 43, 47));
    rect(gs, x - 7, ground - 37, 3, 3, color(235, 119, 72));
    rect(gs, x + 4, ground - 37, 3, 3, color(235, 119, 72));
    rect(gs, x - 13, ground - 50, 26, 4, color(48, 34, 38));
    rect(gs, x - 12, ground - 49, 24.0f * hp / 3.0f, 2,
         color(190, 51, 55));
}

static void draw_scene(GSGLOBAL *gs, float camera, const GameState *game,
                       float tick, int moving)
{
    float w = (float)gs->Width;
    float h = (float)gs->Height;
    float ground = h * 0.78f;
    float hero_x = w * 0.34f;
    float player_x = game->player_x;
    enum Region region = region_at(player_x);
    u64 sky = color(151, 205, 224);
    u64 meadow = color(91, 150, 91);
    u64 path = color(190, 166, 126);
    u64 distant = color(139, 177, 190);
    u64 near_mountains = color(77, 129, 139);

    /* Each region has its own restrained palette and landmark treatment. */
    if (region == REGION_GLOWWOOD) {
        sky = color(22, 39, 62);
        meadow = color(31, 68, 61);
        path = color(72, 83, 79);
        distant = color(49, 77, 105);
        near_mountains = color(35, 60, 81);
    } else if (region == REGION_LAKE) {
        sky = color(170, 202, 213);
        meadow = color(94, 135, 126);
        path = color(157, 153, 132);
        distant = color(130, 164, 176);
        near_mountains = color(83, 122, 139);
    } else if (region == REGION_SUMMIT) {
        sky = color(190, 216, 232);
        meadow = color(116, 139, 137);
        path = color(173, 174, 169);
        distant = color(162, 189, 207);
        near_mountains = color(103, 140, 163);
    }

    rect(gs, 0, 0, w, h, sky);
    if (region == REGION_GLOWWOOD) {
        /* Tiny stars and a moon establish the night-time forest mood. */
        for (int i = 0; i < 22; ++i) {
            float sx = fmodf(i * 73.0f + 19.0f, w);
            float sy = 18.0f + fmodf(i * 31.0f, h * 0.30f);
            rect(gs, sx, sy, (i % 4 == 0) ? 3.0f : 1.5f, 2.0f,
                 color(221, 234, 207));
        }
        rect(gs, w * 0.76f, h * 0.13f, 28, 28, color(202, 219, 211));
    } else {
        rect(gs, w * 0.76f, h * 0.13f, 40, 40, color(255, 226, 151));
    }

    /* Far clouds drift slowly; their screen movement is a parallax layer. */
    for (int i = 0; i < 6; ++i) {
        float cloud_world = i * 230.0f + 45.0f;
        float x = cloud_world - camera * 0.06f;
        x = fmodf(x, w + 120.0f);
        if (x < -60.0f) x += w + 120.0f;
        rect(gs, x, h * (0.12f + (i % 3) * 0.08f), 54, 8,
             color(218, 235, 238));
        rect(gs, x + 12, h * (0.12f + (i % 3) * 0.08f) - 6, 28, 8,
             color(218, 235, 238));
    }

    /* Two distant mountain layers move at different speeds. */
    for (int i = -1; i < 5; ++i) {
        float x = i * 270.0f - fmodf(camera * 0.12f, 270.0f);
        triangle(gs, x, h * 0.65f, x + 145, h * 0.29f,
                x + 300, h * 0.65f, distant);
        x = i * 340.0f - fmodf(camera * 0.24f, 340.0f);
        triangle(gs, x, h * 0.72f, x + 180, h * 0.44f,
                x + 360, h * 0.72f, near_mountains);
    }

    rect(gs, 0, ground, w, h - ground, meadow);
    if (region == REGION_GLOWWOOD) {
        /* Glowing plants are scattered across the forest floor. */
        for (int i = 0; i < 10; ++i) {
            float gx = fmodf(i * 117.0f - camera * 0.82f, w + 30.0f);
            if (gx < -15.0f) gx += w + 30.0f;
            rect(gs, gx, ground + 10.0f + (i % 3) * 3.0f, 4.0f, 7.0f,
                 color(123, 220, 177));
            rect(gs, gx - 2.0f, ground + 8.0f + (i % 3) * 3.0f, 8.0f, 2.0f,
                 color(78, 159, 143));
        }
    }

    /* Region landmarks: old valley stones, lakeside ruins, snowy summit ridges. */
    if (region == REGION_VALLEY) {
        for (int i = 0; i < 4; ++i) {
            float rx = 250.0f + i * 210.0f - camera * 0.72f;
            rect(gs, rx, ground - 38.0f, 13.0f, 38.0f, color(118, 126, 112));
            rect(gs, rx - 5.0f, ground - 42.0f, 23.0f, 6.0f, color(139, 145, 127));
        }
    } else if (region == REGION_LAKE) {
        for (int i = 0; i < 3; ++i) {
            float rx = w * 0.57f + i * 74.0f;
            rect(gs, rx, ground - 68.0f, 12.0f, 68.0f, color(103, 112, 112));
            rect(gs, rx - 7.0f, ground - 74.0f, 26.0f, 8.0f, color(133, 143, 138));
        }
    } else if (region == REGION_SUMMIT) {
        triangle(gs, w * 0.48f, ground, w * 0.69f, ground - 155.0f,
                 w * 0.91f, ground, color(220, 231, 234));
        triangle(gs, w * 0.65f, ground - 125.0f, w * 0.69f, ground - 155.0f,
                 w * 0.75f, ground - 112.0f, color(245, 248, 247));
    }

    /* World objects use world-camera coordinates; the player stays near hero_x. */
    for (int i = -1; i < 8; ++i) {
        float world = i * 180.0f;
        float x = world - camera;
        float curve = 8.0f * sinf((world + camera) * 0.004f);
        rect(gs, x, ground + 22.0f + curve, 190, 38, path);
    }

    /* Lake visible through the first stretch of the journey. */
    if (player_x > 480.0f && player_x < 1750.0f) {
        rect(gs, w * 0.48f, ground - 42, w * 0.45f, 34,
             color(84, 158, 180));
        for (int i = 0; i < 5; ++i)
            rect(gs, w * 0.52f + i * 45.0f, ground - 24 + (i % 2) * 6,
                 28, 2, color(174, 221, 226));
    }

    for (int i = 0; i < 12; ++i) {
        float world = i * 315.0f + 90.0f;
        float x = world - camera;
        if (x > -110 && x < w + 110)
            tree(gs, x, ground + 20, 0.65f + (i % 3) * 0.18f);
    }

    for (int i = 0; i < GAME_ENEMY_COUNT; ++i) {
        float x;
        if (!game->enemies[i].active) continue;
        x = game->enemies[i].x - camera;
        if (x > -40 && x < w + 40)
            draw_enemy(gs, x, ground + 20, game->enemies[i].hp);
    }

    /* Animated blockout traveler. Replace with authored pixel-art sprite sheets later. */
    {
        float phase = moving ? sinf(tick * 0.55f) : 0.0f;
        float bob = moving ? fabsf(phase) * 1.5f : 0.0f;
        float leg_a = phase * 4.0f;
        float leg_b = -phase * 4.0f;
        float attack_x = game->facing > 0 ? hero_x + 9 : hero_x - 43;
        int visible = game->invulnerable == 0 || (game->invulnerable / 3) % 2 == 0;
        if (visible) {
            rect(gs, hero_x - 8, ground - 42 + bob, 16, 17, color(45, 47, 55));
            rect(gs, hero_x - 11, ground - 25 + bob, 22, 25, color(83, 83, 112));
            rect(gs, hero_x - 10 + leg_a, ground - 2 + bob, 7, 14,
                 color(45, 47, 55));
            rect(gs, hero_x + 3 + leg_b, ground - 2 + bob, 7, 14,
                 color(45, 47, 55));
            if (game->attack_animation > 0) {
                rect(gs, attack_x, ground - 29, 34, 5,
                     color(231, 211, 155));
                rect(gs, game->facing > 0 ? hero_x + 35 : hero_x - 40,
                     ground - 37, 5, 20,
                     color(231, 211, 155));
            }
        }
    }

    /* Foreground grass moves faster than the camera for depth. */
    for (int i = 0; i < 18; ++i) {
        float world = i * 92.0f + 25.0f;
        float x = fmodf(world - camera * 1.22f, w + 80.0f);
        if (x < -40.0f) x += w + 80.0f;
        rect(gs, x, ground + 48.0f + (i % 3) * 3.0f, 3, 10,
             color(54, 119, 67));
        rect(gs, x + 5, ground + 52.0f + (i % 2) * 3.0f, 2, 7,
             color(70, 139, 76));
    }
}

int main(void)
{
    GSGLOBAL *gs;
    struct padButtonStatus buttons;
    GameState game;
    float camera = 0.0f, tick = 0.0f;
    int pad_open;
    int pad_motor_setup_state = 0; /* 0=not started, 1=align request pending, 2=done */
    int direction = 0;

    game_init(&game);
    SifInitRpc(0);
    padInit(0);
    pad_open = padPortOpen(0, 0, pad_buffer);

    gs = gsKit_init_global();
    if (!gs) return 1;

    dmaKit_init(D_CTRL_RELE_OFF, D_CTRL_MFD_OFF, D_CTRL_STS_UNSPEC,
                D_CTRL_STD_OFF, D_CTRL_RCYC_8, 1 << DMA_CHANNEL_GIF);
    dmaKit_chan_init(DMA_CHANNEL_GIF);

    gs->PSM = GS_PSM_CT16;
    gs->PSMZ = GS_PSMZ_16;
    gs->DoubleBuffering = GS_SETTING_ON;
    gs->ZBuffering = GS_SETTING_OFF;
    gs->PrimAlphaEnable = GS_SETTING_OFF;

    gsKit_init_screen(gs);
    gsKit_mode_switch(gs, GS_PERSISTENT);
    gsKit_set_test(gs, GS_ZTEST_OFF);

    for (;;) {
        u16 pressed = 0;
        unsigned int game_input = 0;
        if (pad_open && padGetState(0, 0) == PAD_STATE_STABLE) {
            if (pad_motor_setup_state == 0 && padGetReqState(0, 0) == PAD_RSTAT_COMPLETE) {
                /* DualShock 2: enable the large motor; no motor is required for play. */
                const char motor_alignment[6] = { 0, 1, (char)0xff, (char)0xff, (char)0xff, (char)0xff };
                if (padInfoAct(0, 0, -1, 0) > 0 && padSetActAlign(0, 0, motor_alignment))
                    pad_motor_setup_state = 1; /* Wait for libpad's request to finish. */
                else
                    pad_motor_setup_state = 2; /* Unsupported controller: keep playing. */
            }
            if (pad_motor_setup_state == 1 && padGetReqState(0, 0) == PAD_RSTAT_COMPLETE) {
                rumble_ready = 1;
                pad_motor_setup_state = 2;
            }
            if (padRead(0, 0, &buttons) != 0)
                pressed = (u16)(0xFFFFu ^ buttons.btns);
        }

        {
            int select_down = (pressed & PAD_SELECT) != 0;
            if (select_down && !previous_select_down) {
                rumble_enabled = !rumble_enabled;
                if (!rumble_enabled) stop_rumble();
            }
            previous_select_down = select_down;
        }

        if (pressed & PAD_LEFT) game_input |= GAME_INPUT_LEFT;
        if (pressed & PAD_RIGHT) game_input |= GAME_INPUT_RIGHT;
        if (pressed & PAD_SQUARE) game_input |= GAME_INPUT_ATTACK;
        if (pressed & PAD_CIRCLE) game_input |= GAME_INPUT_DODGE;
        if (pressed & PAD_TRIANGLE) game_input |= GAME_INPUT_POTION;
        if (pressed & PAD_CROSS) game_input |= GAME_INPUT_RESTART;

        previous_player_x = game.player_x;
        game_update(&game, game_input);
        direction = game.player_x > previous_player_x ? 1 :
                    game.player_x < previous_player_x ? -1 : 0;
        if (direction) tick += 1.0f;

        {
            float walked = fabsf(game.player_x - previous_player_x);
            distance_since_step += walked;
            if (walked > 0.0f && distance_since_step >= FOOTSTEP_DISTANCE) {
                distance_since_step = 0.0f;
                start_footstep_rumble(surface_at(game.player_x));
            }
        }
        if (rumble_frames_left > 0) {
            --rumble_frames_left;
            if (rumble_frames_left == 0) stop_rumble();
        }

        camera = game.player_x - (float)gs->Width * 0.34f;
        if (camera < 0) camera = 0;
        if (camera > GAME_WORLD_LENGTH - (float)gs->Width)
            camera = GAME_WORLD_LENGTH - (float)gs->Width;

        gsKit_clear(gs, color(151, 205, 224));
        draw_scene(gs, camera, &game, tick, direction != 0);
        draw_hud(gs, &game);
        gsKit_queue_exec(gs);
        gsKit_sync_flip(gs);
    }

    stop_rumble();
    if (pad_open) padPortClose(0, 0);
    padEnd();
    gsKit_deinit_global(gs);
    return 0;
}
