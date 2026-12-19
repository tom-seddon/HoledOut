# Holed Out. Everything generated goes in $(BUILD).

PYTHON3?=python3
NODE?=node
CMAKE?=cmake
BUILD:=build

# Baron, the assembler: built from submodules/baron (pinned) into $(BUILD)/baron, unless BARON names another
BARON_BUILD:=$(BUILD)/baron
BARON?=$(BARON_BUILD)/src/baron
# Ninja if there is one, else CMake's default generator
CMAKE_GENERATOR:=$(if $(shell command -v ninja),-G Ninja,)

# zx02's own Makefile needs GNU make 3.82 or later; macOS's make is 3.81, so use MacPorts' (or Homebrew's) gmake there
ifeq ($(MAKE_VERSION),3.81)
RECENT_GNU_MAKE?=gmake
else
RECENT_GNU_MAKE?=$(MAKE)
endif

ORIG_HFE:=orig/hfe
# build/orig/NAME.ssd and build/orig/NAME/ (files + .inf) for each original disc
DISC_main:=Holed_Out_FSD0121_1
DISC_extra1:=Holed_Out_Extra_Courses_Vol_1_FSD0298_1
DISC_extra2:=Holed_Out_Extra_Courses_Vol_2_FSD0299_1
DISCS:=main extra1 extra2

# built by its own Makefile, its output (objects too) put in $(BUILD)/zx02, so the submodule stays clean
ZX02:=$(BUILD)/zx02/zx02

# what the game has in memory: C.CD (Model B) or C.CB (Master) at &1100, spt at &900, DRIVER at &426, which runs
# from &7C8, sets a BREAK handler at &7E0 and jumps to &1143
TRACE_ENTRIES:=--entry 7C8 --entry 7E0 --entry 1143
TRACE_FILES=--file $(BUILD)/orig/main/$(1)@1100 --file $(BUILD)/orig/main/spt@900 --file $(BUILD)/orig/main/DRIVER@426

.PHONY:all
all: orig dis check asm

##########################################################################

.PHONY:orig
orig: $(foreach D,$(DISCS),$(BUILD)/orig/$(D)/.stamp)

$(BUILD)/orig/%/.stamp: $(BUILD)/orig/%.ssd tools/dfsextract.py tools/dfscat.py
	rm -rf $(BUILD)/orig/$*
	$(PYTHON3) tools/dfsextract.py $< $(BUILD)/orig/$*
	touch $@

.PRECIOUS: $(BUILD)/orig/%.ssd
.SECONDEXPANSION:
$(BUILD)/orig/%.ssd: $(ORIG_HFE)/$$(DISC_$$*).hfe tools/hfe2ssd.py
	mkdir -p $(dir $@)
	$(PYTHON3) tools/hfe2ssd.py $< $@

##########################################################################

.PHONY:dis
dis: $(BUILD)/dis/cd.lst $(BUILD)/dis/cb.lst

$(BUILD)/dis/cd.lst: $(BUILD)/orig/main/.stamp tools/trace6502.py tools/dis6502.py
	mkdir -p $(dir $@)
	$(PYTHON3) tools/trace6502.py $@ $(call TRACE_FILES,C_CD) $(TRACE_ENTRIES)

$(BUILD)/dis/cb.lst: $(BUILD)/orig/main/.stamp tools/trace6502.py tools/dis6502.py
	mkdir -p $(dir $@)
	$(PYTHON3) tools/trace6502.py $@ $(call TRACE_FILES,C_CB) $(TRACE_ENTRIES)

##########################################################################

# The reassembled game: src/holedout.6502 is C.CD (Model B) and DRIVER with MASTER=0, C.CB (Master) with
# MASTER=1; DISC (0, 1, 2 for main, extra1, extra2) picks the disc's two course names, the only difference between
# the three discs' code. ORIGINAL=1 builds the game as it was; ORIGINAL=0 is the improved one.
# `make asm` builds the improved game into $(BUILD)/asm/main/b and, for any machine with sideways RAM,
# $(BUILD)/asm/main/master (the same for every DISC, the course names being in its menu), the course files' code into $(BUILD)/asm/courses, and the packed files
# into $(BUILD)/asm/packed: the course files, COURSE_SPLIT a course (src/layout.6502), SCREEN, and
# the code (C.CD, C.CB, C.SW2), the first two with all else the game starts with (the panel drawn by tools/mkpanel.py, in $(BUILD)/asm/parts).
# `make check` builds the original into $(BUILD)/check/DISC/b and .../master and compares every file with the
# original disc's, byte for byte. Each build directory gets the files, their .inf, a listing (asm.lst) and Baron's
# symbol dump (symbols.json).

ASM:=$(BUILD)/asm
CHECK:=$(BUILD)/check
DISC_NUMBER_main:=0
DISC_NUMBER_extra1:=1
DISC_NUMBER_extra2:=2
COURSE_SPLIT?=2
# 1: one bank of sideways RAM used even where there are two, so each hole comes off the disc (src/layout.6502)
MAX_BANKS?=2

# $(call ASSEMBLE,DIR,ORIGINAL,DISC): both machines' builds for one disc
define ASSEMBLE
mkdir -p $(1)/b $(1)/master
$(BARON) -D MASTER=0 -D DISC=$(DISC_NUMBER_$(3)) -D ORIGINAL=$(2) -D COURSE_SPLIT=$(COURSE_SPLIT) -D MAX_BANKS=$(MAX_BANKS) -p $(1)/b --inf --symbols $(1)/b/symbols.json -v src/holedout.6502 src/driver2.6502 src/ffee.6502 src/boot.6502 > $(1)/b/asm.lst
$(BARON) -D MASTER=1 -D DISC=$(DISC_NUMBER_$(3)) -D ORIGINAL=$(2) -D COURSE_SPLIT=$(COURSE_SPLIT) -D MAX_BANKS=$(MAX_BANKS) -p $(1)/master --inf --symbols $(1)/master/symbols.json -v src/holedout.6502 > $(1)/master/asm.lst

endef

.PHONY:asm
asm: baron zx02 orig
	$(call ASSEMBLE,$(ASM)/main,0,main)
	rm -rf $(ASM)/courses $(ASM)/packed
	mkdir -p $(ASM)/courses $(ASM)/packed
	$(BARON) -D COURSE_SPLIT=$(COURSE_SPLIT) -p $(ASM)/courses --inf --symbols $(ASM)/courses/symbols.json -v src/course.6502 > $(ASM)/courses/asm.lst
	$(PYTHON3) tools/mkcourses.py $(ZX02) $(ASM)/courses/COURSE $(ASM)/courses/symbols.json $(BUILD)/orig $(ASM)/packed
	$(PYTHON3) tools/mkscreen.py $(ZX02) $(BUILD)/orig/main/SCREEN $(ASM)/packed
	$(PYTHON3) tools/mkpanel.py src/boot.6502 $(BUILD)/orig/main/FFEE $(ASM)/parts
	$(PYTHON3) tools/mkcode.py $(ZX02) C.CD $(ASM)/main/b $(ASM)/parts $(BUILD)/orig/main/spt $(ASM)/packed
	$(PYTHON3) tools/mkcode.py $(ZX02) C.CB $(ASM)/main/master $(ASM)/parts $(BUILD)/orig/main/spt $(ASM)/packed
	$(PYTHON3) tools/mkcode.py $(ZX02) C.SW2 $(ASM)/main/master $(ASM)/parts $(BUILD)/orig/main/spt $(ASM)/packed

# $(call COMPARE,DISC)
define COMPARE
cmp $(CHECK)/$(1)/b/C.CD $(BUILD)/orig/$(1)/C_CD
cmp $(CHECK)/$(1)/b/DRIVER $(BUILD)/orig/$(1)/DRIVER
cmp $(CHECK)/$(1)/b/DRIVER2 $(BUILD)/orig/$(1)/DRIVER2
cmp $(CHECK)/$(1)/b/FFEE $(BUILD)/orig/$(1)/FFEE
cmp "$(CHECK)/$(1)/b/!BOOT" "$(BUILD)/orig/$(1)/!BOOT"
cmp $(CHECK)/$(1)/master/C.CB $(BUILD)/orig/$(1)/C_CB

endef

.PHONY:check
check: baron orig
	$(foreach D,$(DISCS),$(call ASSEMBLE,$(CHECK)/$(D),1,$(D)))
	$(foreach D,$(DISCS),$(call COMPARE,$(D)))
	@echo "C.CD, C.CB, DRIVER, DRIVER2, FFEE and !BOOT are identical to the originals on all three discs"

# the improved game, all six courses, on one disc (tools/mkdisc.sh, with submodules/beeb's ssd_create.py):
# $(BUILD)/disc/holedout.ssd, DISC_TRACKS (40 or 80) tracks: 365 of 40 tracks' 400 sectors so far, the catalogue's 2 with them
DISC_TRACKS?=40
.PHONY:disc
disc: asm orig
	mkdir -p $(BUILD)/disc
	PYTHON3=$(PYTHON3) tools/mkdisc.sh $(BUILD)/disc/holedout.ssd $(DISC_TRACKS) $(ASM)/main/b $(ASM)/main/master $(ASM)/packed

# the views of every hole of all six courses, from the tee and after each of VIEW_SHOTS shots, on a Model B (b), a
# Model B with one and two banks of sideways RAM (swr1, swr2: C.CB) and a Master, improved game against the original discs (tools/view_check.sh);
# VIEW_MODELS and VIEW_COURSES pick a subset, e.g. VIEW_MODELS=b VIEW_COURSES="main:C", and VIEW_SHOTS=0 just the tees.
# The original's are in recordings/views, made again only when the harness has changed (tools/recordings.sh)
VIEW_SHOTS?=4
VIEW_MODELS?=b swr1 swr2 master
VIEW_COURSES?=main:C main:P extra1:G extra1:E extra2:D extra2:O
.PHONY:views
views: disc check node_modules/.package-lock.json
	NODE=$(NODE) SHOTS=$(VIEW_SHOTS) tools/view_check.sh $(BUILD) "$(VIEW_MODELS)" "$(VIEW_COURSES)"

# a quick check of a change: 12 holes' views from the tee and after two shots, 144 over VIEW_MODELS (tools/views_short.sh),
# against recordings/views
.PHONY: views_short
views_short: disc
	NODE=$(NODE) tools/views_short.sh $(BUILD) "$(VIEW_MODELS)"

# each step of the ball's flight has to fit in a frame, for its top speed: the work in it, on every hole (tools/flight_time.sh)
.PHONY: flight_times
flight_times: disc
	NODE=$(NODE) tools/flight_time.sh $(BUILD) "$(VIEW_MODELS)"

# the renderer against the original game's on TRIANGLES random triangles on each of VIEW_MODELS: the span tables and the
# screen after each (tools/triangle_check.mjs)
TRIANGLES?=2000
.PHONY:triangle_check
triangle_check: disc check node_modules/.package-lock.json
	set -e; for M in $(VIEW_MODELS); do $(NODE) tools/triangle_check.mjs $$M $(TRIANGLES) $(BUILD); done

# which banks of sideways RAM the front end finds, on nine machines (one and two banks, a B with no ROM board, whose
# sockets each show up in four banks, and so on), and that hole 1 looks the same on all (tools/bank_check.mjs)
.PHONY:bank_check
bank_check: disc node_modules/.package-lock.json
	$(NODE) tools/bank_check.mjs $(BUILD)

# the course menu between rounds: what it loads (nothing with two banks of sideways RAM, which have it already), and that it and
# the course chosen are right, on every machine (tools/menu_check.mjs)
.PHONY:menu_check
menu_check: disc node_modules/.package-lock.json
	$(NODE) tools/menu_check.mjs $(BUILD) $(VIEW_MODELS)

# whole rounds, the improved game against the original discs (tools/round_check.sh, tools/round.mjs): each of ROUNDS
# (NAME=DISCNAME:COURSE:FRONT, the front end's answers) on each of ROUND_MODELS, every view and each hole's scores
# compared, and the improved game's next round started from its menu. The original's rounds choose shots by trial and
# are kept until the harness changes, those of recordings/rounds/list (the default) in recordings/rounds and any others in
# $(BUILD)/rounds/orig; the improved game's replay them. One emulator per CPU at once, the longest rounds first. ROUNDS_ALL: each kind of round on every course (make rounds ROUNDS='$(ROUNDS_ALL)'). ROUND_HOLES ends
# each round sooner, at that hole (kept apart, in build/rounds/holesN).
# The -net machines load the improved game from jsbeeb's emulated Econet file server (tools/net.mjs), C.CB only, and
# play only the rounds in ROUND_NET.
ROUND_MODELS?=b swr1 swr2 master swr1-net swr2-net master-net
ROUND_NET?=stroke
ROUND_HOLES?=18
ROUND_stroke=S,1,RET,R,1
ROUND_match=M,RET,R,1,RET,L,4
ROUND_four=S,4,RET,R,1,RET,L,2,RET,R,3,RET,L,4
ROUNDS?=$(shell cat recordings/rounds/list)
ROUND_COURSES=main:C main:P extra1:G extra1:E extra2:D extra2:O
ROUNDS_ALL=$(foreach c,$(ROUND_COURSES),$(foreach k,stroke match four,$(k)$(lastword $(subst :, ,$(c)))=$(c):$(ROUND_$(k))))
.PHONY:rounds
rounds: disc check node_modules/.package-lock.json
	NODE=$(NODE) HOLES=$(ROUND_HOLES) NET_ROUNDS='$(ROUND_NET)' tools/round_check.sh $(BUILD) "$(ROUND_MODELS)" "$(ROUNDS)"

# relocation test: the source assembled with SHIFT_PAD bytes inserted near the start, so nearly everything moves; hole 1
# played on a Model B and a Master must give the same view as the original disc's, and each of SHIFT_ROUNDS (recorded
# rounds on the main disc: stroke, match) every screen the same as its recording (about 5 minutes a round, both machines at once)
SHIFT_PAD?=37
SHIFT_ROUNDS?=stroke
.PHONY:shift_test
shift_test: baron orig node_modules/.package-lock.json
	BARON=$(abspath $(BARON)) NODE=$(NODE) PYTHON3=$(PYTHON3) SHIFT_ROUNDS='$(SHIFT_ROUNDS)' tools/shift_test.sh $(BUILD) $(BUILD)/orig/main $(ORIG_HFE)/$(DISC_main).hfe $(SHIFT_PAD)

##########################################################################

# Phony when it's ours: CMake decides whether anything needs rebuilding (configuring once)
.PHONY:baron
baron:
ifeq ($(BARON),$(BARON_BUILD)/src/baron)
	@test -f submodules/baron/extern/richc/CMakeLists.txt || (echo "submodules/baron is incomplete: git submodule update --init --recursive" && false)
	test -f $(BARON_BUILD)/CMakeCache.txt || $(CMAKE) -S submodules/baron -B $(BARON_BUILD) $(CMAKE_GENERATOR) -DCMAKE_BUILD_TYPE=Release
	$(CMAKE) --build $(BARON_BUILD)
endif

# phony: zx02's Makefile decides whether anything needs rebuilding
.PHONY:zx02
zx02:
	@test -f submodules/zx02/Makefile || (echo "submodules/zx02 is empty: git submodule update --init" && false)
	$(RECENT_GNU_MAKE) -C submodules/zx02 BUILD=$(abspath $(BUILD)/zx02) $(abspath $(ZX02))

.PHONY:compress_stats
compress_stats: zx02 orig
	$(PYTHON3) tools/compress_stats.py $(ZX02) $(BUILD)/orig

# rounds of 9 holes (tools/nine_check.sh): the recorded rounds' courses and players, but only src/nine.6502's holes, on each of
# ROUND_MODELS: one player's views the same as the original's of those holes in its round of 18, more players' screens the same on
# every machine, the holes in order, the score card's table, and the next round, of 9 on another course. About 18 minutes
# on 16 cores, as more players' shots are chosen by trial.
.PHONY:nine_check
nine_check: disc node_modules/.package-lock.json
	NODE=$(NODE) PYTHON3=$(PYTHON3) tools/nine_check.sh $(BUILD) "$(filter-out %-net,$(ROUND_MODELS))"

# a map of every hole of all six courses (tools/holemap.py, docs/course_format.md), SVG and PNG, in $(BUILD)/maps
.PHONY:maps
maps: orig
	$(PYTHON3) tools/holemap.py $(BUILD)/orig $(BUILD)/maps

##########################################################################

# hole 1's drawing on a Model B, in jsbeeb: profile by routine, and counts

# where the waiting goes (tools/loadtime.mjs): boot to the first question, the last answer to hole 1's first triangle,
# and the load of each hole LOAD_HOLES after the drive has stopped: the original disc on a Model B and a Master, then
# the improved one on a Model B, a Model B with one and two banks of sideways RAM, and a Master
LOAD_HOLES?=1-3
.PHONY:load_times
load_times: check disc node_modules/.package-lock.json
	$(NODE) tools/loadtime.mjs $(BUILD)/orig/main.ssd $(CHECK)/main/b/symbols.json b S,1,RET,R,1,C,C,Y "" $(LOAD_HOLES)
	$(NODE) tools/loadtime.mjs $(BUILD)/orig/main.ssd $(CHECK)/main/master/symbols.json master S,1,RET,R,1,C,Y 1 $(LOAD_HOLES)
	$(NODE) tools/loadtime.mjs $(BUILD)/disc/holedout.ssd $(ASM)/main/b/symbols.json b S,1,RET,R,1,1,1,5,C,Y "" $(LOAD_HOLES)
	$(NODE) tools/loadtime.mjs $(BUILD)/disc/holedout.ssd $(ASM)/main/master/symbols.json swr1 S,1,RET,R,1,1,1,5,C,Y "" $(LOAD_HOLES)
	$(NODE) tools/loadtime.mjs $(BUILD)/disc/holedout.ssd $(ASM)/main/master/symbols.json swr2 S,1,RET,R,1,1,1,5,C,Y "" $(LOAD_HOLES)
	$(NODE) tools/loadtime.mjs $(BUILD)/disc/holedout.ssd $(ASM)/main/master/symbols.json master S,1,RET,R,1,1,1,5,C,Y "" $(LOAD_HOLES)

.PHONY:profile
profile: $(BUILD)/dis/cd.lst node_modules/.package-lock.json
	mkdir -p $(BUILD)/profile
	$(NODE) tools/hole_profile.mjs $(BUILD)/profile/hole1.json $(BUILD)/profile/hole1.png
	$(PYTHON3) tools/profsum.py $(BUILD)/profile/hole1.json $(BUILD)/dis/cd.lst 30

# negative control for the harness's BRK trap (tools/beeb.mjs): an error from BASIC must fail the run
.PHONY:brk_check
brk_check: node_modules/.package-lock.json
	$(NODE) tools/brk_check.mjs

.PHONY:draw_stats
draw_stats: node_modules/.package-lock.json
	$(NODE) tools/draw_stats.mjs

node_modules/.package-lock.json: package.json package-lock.json
	npm ci
	touch $@

##########################################################################

.PHONY:clean
clean:
	rm -rf $(BUILD)/orig $(BUILD)/dis $(BUILD)/asm $(BUILD)/disc $(BUILD)/shift $(BUILD)/zx02 $(BUILD)/baron $(BUILD)/profile
	rm -rf $(BUILD)/maps
