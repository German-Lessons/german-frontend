"use client";
import Link from "next/link";
import { useState, useEffect, useCallback, useRef } from "react";
import {
  BookOpen,
  Play,
  Pause,
  RotateCcw,
  Check,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { openLessons } from "@/lib/open-course";
import { visible, Item } from "@/lib/data";
import { storage } from "@/lib/services";
import { useHub } from "../provider";
import { Empty, Attachment, PageTitle, Bar } from "../shared";
import { Button } from "../ui/button";
import { Mascot } from "../mascot";
import { DeutschHubMascot } from "../deutschhub-mascot";
import { toast } from "sonner";
type Speed = "Normal" | "Slow";
const secondsPerWord = 5;

function usePronunciation() {
  const [active, setActive] = useState<string>();
  const cancel = useRef<(() => void) | null>(null);
  const stop = useCallback(() => {
    cancel.current?.();
    cancel.current = null;
    setActive(undefined);
  }, []);

  useEffect(() => () => cancel.current?.(), []);

  const play = useCallback(
    (word: string, speed: Speed = "Normal") => {
      stop();
      setActive(word);
      const finish = () => {
        cancel.current = null;
        setActive(undefined);
      };
      const simulate = () => {
        const timer = window.setTimeout(finish, speed === "Slow" ? 2000 : 1100);
        cancel.current = () => window.clearTimeout(timer);
        toast("Pronunciation preview only. German speech is unavailable.", {
          id: "speech-unavailable",
        });
      };
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
        simulate();
        return;
      }
      const speech = new SpeechSynthesisUtterance(word);
      speech.lang = "de-DE";
      speech.rate = speed === "Slow" ? 0.5 : 0.78;
      speech.onend = finish;
      speech.onerror = simulate;
      cancel.current = () => {
        speech.onend = speech.onerror = null;
        window.speechSynthesis.cancel();
      };
      window.speechSynthesis.speak(speech);
    },
    [stop],
  );
  return { active, play, stop };
}

function VocabularyRow({
  entry,
  active,
  pronounce,
}: {
  entry: string;
  active: boolean;
  pronounce: (word: string, speed: Speed) => void;
}) {
  const [word, meaning] = entry.split(" = ");
  const [lastSpeed, setLastSpeed] = useState<Speed>("Normal");
  return (
    <div className="row-hover row text-sm">
      <div className="flex flex-col flex-1 min-w-24">
        <strong lang="de">{word}</strong>
        {meaning}
      </div>
      <div role="group" aria-label={word} className="flex items-center gap-1">
        {(["Normal", "Slow"] as const).map((speed) => (
          <Button
            key={speed}
            size="sm"
            className="px-2"
            variant={active && lastSpeed === speed ? "default" : "outline"}
            aria-label={speed + " pronunciation for " + word}
            onClick={() => {
              setLastSpeed(speed);
              pronounce(word, speed);
            }}
          >
            {speed}
          </Button>
        ))}
        <Button
          size="sm"
          className="px-2"
          variant="ghost"
          title="Replay"
          aria-label={"Replay " + word}
          onClick={() => pronounce(word, lastSpeed)}
        >
          <RotateCcw />
        </Button>
      </div>
    </div>
  );
}

function Media({
  item,
  second,
  seek,
  playing,
  set,
  play,
  stop,
}: {
  item: Item;
  second: number;
  seek: React.Dispatch<React.SetStateAction<number>>;
  playing: boolean;
  set: (playing: boolean) => void;
  play: (word: string) => void;
  stop: () => void;
}) {
  const words = item.words.split("\n").filter(Boolean),
    url = storage.url(item.file);
  const length = words.length * secondsPerWord;
  const parts =
    words[
      Math.min(Math.floor(second / secondsPerWord), words.length - 1)
    ]?.split(" = ");
  const word = parts?.[0];
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => seek((t) => Math.min(t + 1, length)), 1000);
    return () => clearInterval(timer);
  }, [playing, seek, length]);
  const currentWord = playing && second < length ? word : undefined;
  useEffect(() => {
    if (currentWord) play(currentWord);
  }, [currentWord, play]);
  if (!parts)
    return url && /\.(mp4|webm|mov)$/i.test(item.file) ? (
      <video controls src={url} className="w-full rounded-xl" />
    ) : url && /\.(mp3|wav|ogg|m4a)$/i.test(item.file) ? (
      <audio controls src={url} className="w-full" />
    ) : null;
  return (
    <div className="bg-[radial-gradient(circle_at_50%_18%,#8c4022_0%,#581609_58%,#3c150c_100%)] text-cream rounded-2xl p-5 sm:p-6 text-center border border-clay/35 shadow-[inset_0_1px_0_rgba(255,249,241,0.14),0_12px_28px_-14px_rgba(60,21,12,0.5)]">
      <span className="text-xs uppercase tracking-widest text-sand">
        {second === length ? (
          <span className="inline-flex items-center gap-2">
            <Check size={16} /> Video completed
          </span>
        ) : (
          "Vocabulary video · Demo"
        )}
      </span>
      <div key={parts[0]} className="py-5 fade">
        <Mascot mood="study" className="mx-auto w-16 mb-3" />
        <h2 lang="de">{parts[0]}</h2>
        <div className="text-sm h-6">
          {second % secondsPerWord >= 2 || second === length ? parts[1] : ""}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Button
          size="icon"
          variant="light"
          aria-label={playing ? "Pause video" : "Play video"}
          onClick={() => {
            if (playing) stop();
            if (second === length) seek(0);
            set(!playing);
          }}
        >
          {playing ? <Pause /> : <Play />}
        </Button>
        <input
          aria-label="Video position"
          className="min-w-0 flex-1"
          type="range"
          max={length}
          value={second}
          onChange={(e) => seek(+e.target.value)}
        />
        <span className="text-xs">
          {second}s / {length}s
        </span>
      </div>
    </div>
  );
}
export function Lesson({
  id,
  general = false,
}: {
  id: string;
  general?: boolean;
}) {
  const base = general ? "/learner" : "/student";
  const { active, play, stop } = usePronunciation();
  const [playing, setPlaying] = useState(false);
  const { s, update } = useHub(),
    items = general ? openLessons : visible(s, "lectures"),
    k = items.findIndex((x) => x.id === id),
    item = items[k],
    p = s.progress[id] || 0,
    duration =
      (item?.words.split("\n").filter(Boolean).length || 0) * secondsPerWord,
    video = duration ? s.lessonVideo?.[id] : undefined;
  const finished = video === "ended" || video === "confirmed";
  const reviewing = video === "reviewing";
  const [second, seek] = useState(finished ? duration : 0);
  // Only explicit confirmation changes the student's saved course progress.
  const progress = finished
    ? 100
    : reviewing
      ? Math.floor((second / duration) * 100)
      : p;
  useEffect(() => {
    if (item && !p) update((d) => (d.progress[id] = 10));
  }, [id, p, item, update]);
  useEffect(() => {
    if (!duration || second < duration) return;
    if (playing) {
      stop();
      setPlaying(false);
    }
    if (!finished) {
      update((d) => {
        (d.lessonVideo ??= {})[id] = "ended";
      });
    }
  }, [duration, second, playing, stop, finished, id, update]);
  if (!item)
    return (
      <Empty title="Lesson unavailable">
        <Link href={base + "/lessons"}>Back to lessons</Link>
      </Empty>
    );
  return (
    <>
      <PageTitle
        title={item.title}
        info={item.topic + " · " + item.group + " · " + item.minutes + " min"}
      />
      <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]">
        <article className="card stack">
          <h2 className="actions">
            <BookOpen />
            Lesson notes
          </h2>
          <p className="whitespace-pre-line">{item.description}</p>
          {item.attachments?.map((file) => (
            <Attachment key={file} file={file} />
          ))}
          {item.file && <Attachment file={item.file} />}
          <Media
            key={id}
            item={item}
            second={second}
            seek={seek}
            playing={playing}
            set={setPlaying}
            play={play}
            stop={stop}
          />
        </article>
        <div className="stack">
          {item.words && (
            <div className="card stack">
              <h2>Vocabulary</h2>
              <div className="lines">
                {item.words
                  .split("\n")
                  .filter(Boolean)
                  .map((w) => (
                    <VocabularyRow
                      key={w}
                      entry={w}
                      active={!playing && active === w.split(" = ")[0]}
                      pronounce={(word, speed) => {
                        setPlaying(false);
                        play(word, speed);
                      }}
                    />
                  ))}
              </div>
            </div>
          )}
          {p === 100 && !video ? (
            <div className="stack">
              <DeutschHubMascot
                mode="scene"
                variant="celebrating"
                context="lesson-detail"
                animation="celebrate"
                confetti
                interactive
                message="Super gemacht!"
                subtext="Weiter so!"
              />
              <Empty
                hideMascot
                success
                title="Sehr gut!"
                detail="Lesson completed."
              />
            </div>
          ) : (
            <div className="card stack">
              {reviewing && (
                <span className="tag self-start" role="status">
                  <RotateCcw size={14} /> Reviewing lesson
                </span>
              )}
              <h2>{progress}% complete</h2>
              <Bar value={progress} />
              {video === "confirmed" ? (
                <div className="stack">
                  <div className="actions text-wine font-semibold" role="status">
                    <Check size={18} /> Lesson completed
                  </div>
                  <DeutschHubMascot
                    mode="scene"
                    variant="celebrating"
                    context="lesson-detail"
                    animation="celebrate"
                    confetti
                    interactive
                    message="Super gemacht!"
                    subtext="Weiter so!"
                  />
                </div>
              ) : (
                <Button
                  onClick={() => {
                    update((d) => {
                      if (d.progress[id] !== 100) {
                        d.progress[id] = 100;
                        d.activity[general ? "learner" : "student"].unshift(
                          "Completed " + item.title,
                        );
                      }
                      if (d.lessonVideo) {
                        if (finished) d.lessonVideo[id] = "confirmed";
                        else delete d.lessonVideo[id];
                      }
                    });
                    toast.success("Lesson completed!");
                  }}
                >
                  <Check /> Mark as complete
                </Button>
              )}
              {finished && (
                <Button
                  variant="outline"
                  onClick={() => {
                    stop();
                    setPlaying(false);
                    seek(0);
                    update((d) => {
                      (d.lessonVideo ??= {})[id] = "reviewing";
                    });
                  }}
                >
                  <RotateCcw /> Learn again
                </Button>
              )}
            </div>
          )}
          {p !== 100 && video !== "confirmed" && (
            <DeutschHubMascot
              mode="compact"
              variant="studying"
              context="lesson-detail"
              size="sm"
              interactive
              message={reviewing ? "Noch einmal! Du schaffst das." : "Lies langsam und klar."}
              subtext="Sprich die Wörter laut."
            />
          )}
        </div>
      </div>
      <div className="row mt-6">
        {k > 0 && (
          <Button asChild variant="outline">
            <Link href={base + "/lessons/" + items[k - 1].id}>
              <ChevronLeft />
              Previous lesson
            </Link>
          </Button>
        )}
        <Button className="ml-auto" asChild>
          <Link
            href={
              items[k + 1]
                ? base + "/lessons/" + items[k + 1].id
                : base + "/exercises"
            }
          >
            {items[k + 1] ? "Next lesson" : "Practice exercises"}
            <ChevronRight />
          </Link>
        </Button>
      </div>
    </>
  );
}
