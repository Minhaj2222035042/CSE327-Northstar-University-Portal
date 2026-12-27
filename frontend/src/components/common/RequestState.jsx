export default function RequestState({error,loading,children}) {
  if (error) return <p role="alert">{error}</p>;
  if (loading) return <p role="status">{loading}</p>;
  return children;
}
