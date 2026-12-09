import { cn } from "cn";

type AvatarProps = {
  image: string | null | undefined;
  username: string;
  className?: string;
};

export default function Avatar({ image, username, className }: AvatarProps) {
  return (
    <span
      className={cn(
        "bg-muted text-muted-foreground inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-semibold uppercase",
        className,
      )}
    >
      {image ? (
        // biome-ignore lint/performance/noImgElement: a remote avatar needs no image optimization
        <img
          src={image}
          alt=""
          referrerPolicy="no-referrer"
          className="size-full object-cover"
        />
      ) : (
        username.charAt(0)
      )}
    </span>
  );
}
