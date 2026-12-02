type CatalogLoadErrorProps = {
  title?: string;
  message?: string;
  onRetry: () => void;
};

const CatalogLoadError = ({
  title = 'Products could not be loaded',
  message = 'There was a problem loading the current catalog. Please try again in a moment.',
  onRetry,
}: CatalogLoadErrorProps) => (
  <section role="alert" className="mx-auto my-8 max-w-xl rounded-xl border border-border bg-card p-5 text-center shadow-sm sm:p-7">
    <h2 className="font-cinzel text-lg font-bold text-foreground">{title}</h2>
    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{message}</p>
    <button
      type="button"
      onClick={onRetry}
      className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-maroon px-5 text-sm font-bold text-white transition hover:bg-saffron focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      Try again
    </button>
  </section>
);

export default CatalogLoadError;
