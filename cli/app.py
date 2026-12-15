"""
Martini Builder desktop CLI.

Usage:
    python app.py (--input molecule.sdf | --smiles SMILES) [--mapping rules.json]
                  [--input-ndx mapping.ndx] [--input-itp mapping.itp]
                  [--output-gro ligand.gro] [--output-itp ligand.itp]
                  [--output-ndx mapping.ndx] [--output-json bead-mapping.json]
                  [--output-sdf ligand.sdf]

The molecule is given either as an SDF file (--input) or as a SMILES (--smiles),
from which the app generates a 3D conformer. Supplying --input-ndx restores the
atom-to-bead mapping; additionally supplying --input-itp restores bead types,
bonds, angles, dihedrals and virtual sites. --input-ndx requires --input, and
--input-itp requires --input-ndx.

Requires the app to be built first:
    quasar build
"""

import argparse
import http.server
import os
import socket
import sys
import threading
import urllib.parse

import webview

DIST_DIR = os.path.normpath(
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "dist", "spa")
)


class SpaHandler(http.server.SimpleHTTPRequestHandler):
    """Serve the Quasar SPA; fall back to index.html for unknown paths."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIST_DIR, **kwargs)

    def log_message(self, fmt, *args):  # suppress request logs
        pass

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        fs_path = os.path.join(DIST_DIR, parsed.path.lstrip("/"))
        if not os.path.isfile(fs_path):
            self.path = "/index.html"
        super().do_GET()


def _free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class Api:
    """Methods exposed to the web app via window.pywebview.api.*"""

    def __init__(
        self,
        sdf_path: str | None,
        smiles: str | None,
        mapping_path: str | None,
        ndx_path: str | None,
        itp_path: str | None,
        outputs: dict[str, str],
    ):
        self._sdf_path = os.path.abspath(sdf_path) if sdf_path else None
        self._smiles = smiles
        self._mapping_path = os.path.abspath(mapping_path) if mapping_path else None
        self._ndx_path = os.path.abspath(ndx_path) if ndx_path else None
        self._itp_path = os.path.abspath(itp_path) if itp_path else None
        self._outputs = outputs

    @staticmethod
    def _read(path: str | None):
        if path and os.path.isfile(path):
            with open(path) as f:
                return f.read()
        return None

    def get_initial_sdf(self):
        return self._read(self._sdf_path)

    def get_initial_smiles(self):
        return self._smiles

    def get_initial_mapping(self):
        return self._read(self._mapping_path)

    def get_initial_ndx(self):
        return self._read(self._ndx_path)

    def get_initial_itp(self):
        return self._read(self._itp_path)

    def save_file(self, file_type: str, content: str):
        path = self._outputs.get(file_type)
        if not path:
            print(f'Warning: no output path configured for type "{file_type}"')
            return False
        os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
        with open(path, "w") as f:
            f.write(content)
        print(f"Saved: {os.path.abspath(path)}")
        return True


def main():
    parser = argparse.ArgumentParser(
        description="Martini Builder — interactive CG bead-mapping tool"
    )
    molecule = parser.add_mutually_exclusive_group(required=True)
    molecule.add_argument(
        "--input",
        "-i",
        metavar="SDF",
        help="SDF file with 3D coordinates of the molecule",
    )
    molecule.add_argument(
        "--smiles",
        "-s",
        metavar="SMILES",
        help="SMILES of the molecule, from which a 3D conformer is generated",
    )
    parser.add_argument(
        "--mapping",
        "-m",
        metavar="JSON",
        help="Bead-type mapping rules JSON to load on startup",
    )
    parser.add_argument(
        "--input-ndx",
        metavar="NDX",
        help="Existing mapping.ndx to restore the atom-to-bead assignment",
    )
    parser.add_argument(
        "--input-itp",
        metavar="ITP",
        help=(
            "Existing mapping.itp to restore bead types, bonds, angles, "
            "dihedrals and virtual sites (requires --input-ndx)"
        ),
    )
    parser.add_argument(
        "--output-gro",
        metavar="FILE",
        default="ligand.gro",
        help="Output .gro file (default: ligand.gro)",
    )
    parser.add_argument(
        "--output-itp",
        metavar="FILE",
        default="ligand.itp",
        help="Output .itp file (default: ligand.itp)",
    )
    parser.add_argument(
        "--output-ndx",
        metavar="FILE",
        default="mapping.ndx",
        help="Output .ndx file (default: mapping.ndx)",
    )
    parser.add_argument(
        "--output-json",
        metavar="FILE",
        default="bead-mapping.json",
        help="Output mapping .json file (default: bead-mapping.json)",
    )
    parser.add_argument(
        "--output-sdf",
        metavar="FILE",
        default="ligand.sdf",
        help="Output .sdf file of the conformer generated with --smiles (default: ligand.sdf)",
    )
    args = parser.parse_args()

    if not os.path.isdir(DIST_DIR):
        print(f"Error: built app not found at {DIST_DIR}")
        print('Run "quasar build" first.')
        sys.exit(1)

    # The .ndx/.itp atom numbers refer to a saved SDF, not to a regenerated conformer.
    if args.input_ndx and not args.input:
        parser.error("--input-ndx requires --input")
    if args.input_itp and not args.input_ndx:
        parser.error("--input-itp requires --input-ndx")
    for option, path in [
        ("--input", args.input),
        ("--mapping", args.mapping),
        ("--input-ndx", args.input_ndx),
        ("--input-itp", args.input_itp),
    ]:
        if path and not os.path.isfile(path):
            parser.error(f"{option}: file not found: {path}")

    outputs = {
        "gro": args.output_gro,
        "itp": args.output_itp,
        "ndx": args.output_ndx,
        "json": args.output_json,
        "sdf": args.output_sdf,
    }

    port = _free_port()
    server = http.server.HTTPServer(("127.0.0.1", port), SpaHandler)
    threading.Thread(target=server.serve_forever, daemon=True).start()

    api = Api(
        args.input, args.smiles, args.mapping, args.input_ndx, args.input_itp, outputs
    )
    webview.create_window(
        "Martini Mapper",
        url=f"http://127.0.0.1:{port}/?cli",  # ?cli: the app hides its loading dialog
        js_api=api,
        width=1400,
        height=900,
        min_size=(800, 600),
    )
    webview.start()
    server.shutdown()


if __name__ == "__main__":
    main()
